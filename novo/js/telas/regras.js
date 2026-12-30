// VERSÃO: v1.2.0 (29/12/2026)
import { gravar, ler } from '../banco.js';
import * as R from '../regras.js';
import { $, avisar, ddmm, esc, espera, falha, plural } from '../ui.js';
import { abrirFiscal, buscarFiscal, corpoFiscal, resumoFiscal } from './fiscal.js';

let d = null;
let parte = 'alertas';
let busca = '';
let marcados = new Set();
let desfazer = null;
let gravando = false;
const rasc = new Map();

const lista = (grupo) => ({ alerta: d.alertas, conciliacao: d.conciliacao, mensagem: d.mensagens }[grupo]);
const achar = (grupo, codigo) => lista(grupo).find((x) => x.codigo === codigo);
const v = (g, r, c) => R.valor(rasc, g, r, c);
const TOM = { critico: 'agora', atencao: 'atencao', informativo: 'neutro' };
const op = (o, s) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === s ? ' selected' : ''}>${n}</option>`).join('');
const rascunho = (g, r) => (rasc.has(`${g}|${r.codigo}`) ? '<b class="cuidado">Mudou.</b> ' : '');
const usos = (r) => (r.usos ? `Usada ${plural(r.usos, 'vez', 'vezes')}, última em ${ddmm(r.ultimo)}.` : 'Ainda não foi usada.');

const linhaAlerta = (a) => {
  const on = v('alerta', a, 'ligado');
  const g = v('alerta', a, 'gravidade');
  return `<li class="empresa"><label class="marca"><input type="checkbox" data-f="marca" value="${esc(a.codigo)}" aria-label="Selecionar ${esc(a.nome)}"${marcados.has(a.codigo) ? ' checked' : ''}></label>
    <button class="nome" data-a="alerta" data-p="${esc(a.codigo)}">${esc(a.nome)}<small>${rascunho('alerta', a)}${a.saiu ? `Saiu ${plural(a.saiu, 'vez', 'vezes')} no robô em 30 dias` : 'Não saiu no robô em 30 dias'}${a.usa_dias ? `. ${v('alerta', a, 'dias')} dias antes` : ''}</small></button>
    <span class="etiqueta ${on ? TOM[g] : 'neutro'}">${on ? R.GRAVIDADES[g] : 'Desligado'}</span></li>`;
};

const linhaRegra = (r) => {
  const m = v('conciliacao', r, 'modo');
  const opcoes = Object.fromEntries(r.modos.map((k) => [k, R.MODOS[k]]));
  return `<li class="regra-l"><div><b>${esc(R.nomeCurto(r))}</b><small>${rascunho('conciliacao', r)}${esc(r.texto || '')} ${usos(r)}${r.excecoes ? ` ${plural(r.excecoes, 'exceção', 'exceções')} de cliente.` : ''}</small></div>
    ${r.modos.length ? `<select data-f="modo" data-p="${esc(r.codigo)}" aria-label="Modo de ${esc(R.nomeCurto(r))}">${op(opcoes, m)}</select>` : ''}</li>`;
};

const linhaMensagem = (m) => {
  const on = v('mensagem', m, 'ligado');
  return `<li class="pessoa"><button class="nome" data-a="mensagem" data-p="${esc(m.codigo)}">${esc(m.nome)}<small>${rascunho('mensagem', m)}${m.viram ? `${plural(m.viram, 'pessoa viu', 'pessoas viram')} e ${m.terminaram} ${m.terminaram === 1 ? 'concluiu' : 'concluíram'} em 30 dias` : 'Ninguém viu em 30 dias'}. Aparece ${esc(R.quando(m))}.</small></button>
    <span class="etiqueta ${m.fixa || !on ? 'neutro' : 'ok'}">${m.fixa ? 'Obrigatória' : on ? 'Ligada' : 'Pausada'}</span></li>`;
};

const corpo = {
  fiscal: () => corpoFiscal(busca),
  mensagens() {
    const l = d.mensagens.filter((m) => R.contem({ ...m, texto: m.textos.map((t) => `${t.titulo} ${t.texto}`).join(' ') }, busca));
    if (!l.length) return '<p>Nenhuma mensagem com esse texto.</p>';
    return R.porTema(l).map(([t, g]) => `<h2>${esc(t)}</h2><ul class="lista">${g.map(linhaMensagem).join('')}</ul>`).join('');
  },
  alertas() {
    const l = d.alertas.filter((a) => R.contem(a, busca));
    if (!l.length) return '<p>Nenhum alerta com esse nome.</p>';
    return R.porTema(l).map(([t, g]) => `<h2>${esc(t)}</h2><ul class="lista">${g.map(linhaAlerta).join('')}</ul>`).join('');
  },
  conciliacao() {
    const l = d.conciliacao.filter((r) => R.contem(r, busca));
    if (!l.length) return '<p>Nenhuma regra com esse nome.</p>';
    return R.porGrupo(l).map(([t, g]) => `<details${busca || !/^(Dic|Fix)/.test(t) ? ' open' : ''}><summary>${t} (${g.length})</summary>${/^Fix/.test(t) ? '<p class="apoio">Estão no código. Para mudar, peça ao Claude.</p>' : ''}<ul class="lista">${g.map(linhaRegra).join('')}</ul></details>`).join('');
  },
  historico: () => (d.historico.length ? `<ul class="lista">${d.historico.map((h) => `<li class="regra-l"><div><b>${esc(h.nome)}</b><small>${esc(R.diferencas(h.antes, h.depois).join('. '))}. ${esc(h.motivo)}</small></div><small>${ddmm(h.quando.slice(0, 10))}, ${h.quando.slice(11)}</small></li>`).join('')}</ul>` : '<p>Nada mudou por aqui ainda.</p>'),
};

const barra = () => {
  const m = parte === 'alertas' && marcados.size ? `<div><b>${plural(marcados.size, 'selecionado', 'selecionados')}</b> <button data-a="lote" data-k2="ligado" data-p="1">Ligar</button><button data-a="lote" data-k2="ligado" data-p="">Desligar</button>${Object.entries(R.GRAVIDADES).map(([k, n]) => `<button data-a="lote" data-k2="gravidade" data-p="${k}">${n}</button>`).join('')}</div>` : '';
  const r = rasc.size ? `<div><b>${plural(rasc.size, 'mudança', 'mudanças')} sem gravar</b> <button data-a="revisar">Revisar</button><button data-a="descartar">Descartar</button></div>` : '';
  if (m || r) return `<div class="lote" role="region" aria-label="Mudanças">${m}${r}</div>`;
  return desfazer ? `<p>${plural(desfazer.length, 'mudança gravada', 'mudanças gravadas')}. <button class="texto" data-a="desfazer">Desfazer</button></p>` : '';
};

function repintar(alvo) {
  const abertos = [...alvo.querySelectorAll('#lista-regras details')].map((x) => x.open);
  $('#lista-regras', alvo).innerHTML = corpo[parte]();
  const novos = alvo.querySelectorAll('#lista-regras details');
  if (!busca && novos.length === abertos.length) novos.forEach((x, i) => { x.open = abertos[i]; });
  $('#barra-regras', alvo).innerHTML = barra();
}

function pintar(alvo) {
  const off = d.alertas.filter((a) => !a.ligado).length;
  alvo.innerHTML = `<h1>Regras</h1><div class="fichas" role="group" aria-label="Parte">${Object.entries(R.PARTES).map(([k, n]) => `<button data-a="parte" data-p="${k}" aria-pressed="${k === parte}">${n}</button>`).join('')}</div>
    ${parte === 'historico' ? '' : `<input type="search" id="busca-regra" placeholder="Buscar" aria-label="Buscar regra" value="${esc(busca)}">`}
    <p class="apoio">${{ alertas: `${d.alertas.length} alertas, ${plural(off, 'desligado', 'desligados')}. Valem para todas as empresas.`, conciliacao: 'Valem para as próximas importações, em todas as empresas.', mensagens: 'Janelas que o app mostra sozinho, em todas as empresas.', fiscal: parte === 'fiscal' ? resumoFiscal() : '', historico: '' }[parte]}</p>
    <div id="lista-regras">${corpo[parte]()}</div><div id="barra-regras">${barra()}</div>`;
  $('#busca-regra', alvo)?.addEventListener('input', (ev) => { busca = ev.target.value; repintar(alvo); });
}

const buscar = async () => { [d] = await Promise.all([ler('fn_regras_painel'), buscarFiscal()]); };

export async function telaRegras(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Regras</h1>${espera('Lendo')}`;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Regras</h1>${falha('as regras', e)}`; }
}

function janela(html, aoFechar) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  j.innerHTML = html;
  j.returnValue = '';
  j.onclose = () => aoFechar?.(j.returnValue, j);
  j.showModal();
  return j;
}

function abrir(a, alvo) {
  janela(`<h2 id="j-t">${esc(a.nome)}</h2><p>${esc(a.origem || a.tema)}</p>
    <p class="apoio">${a.saiu ? `Saiu ${plural(a.saiu, 'vez', 'vezes')} no resumo do robô em 30 dias, em ${plural(a.empresas, 'empresa', 'empresas')}.` : 'Não saiu no resumo do robô em 30 dias.'}</p>
    <form method="dialog"><label class="opcao"><input type="checkbox" id="r-on"${v('alerta', a, 'ligado') ? ' checked' : ''}>Ligado</label>
    <label class="campo" for="r-grav">Gravidade</label><select id="r-grav">${op(R.GRAVIDADES, v('alerta', a, 'gravidade'))}</select>
    ${a.usa_dias ? `<label class="campo" for="r-dias">Avisar quantos dias antes</label><input id="r-dias" inputmode="numeric" pattern="[0-9]{1,3}" title="De 0 a 999" required value="${v('alerta', a, 'dias') ?? ''}">` : ''}
    <div class="pe"><button class="principal" value="ok">Aplicar</button><button value="x" formnovalidate>Cancelar</button></div></form>`, (r, j) => {
    if (r !== 'ok') return;
    R.mudar(rasc, 'alerta', a, 'ligado', $('#r-on', j).checked);
    R.mudar(rasc, 'alerta', a, 'gravidade', $('#r-grav', j).value);
    const n = a.usa_dias ? R.diasValidos($('#r-dias', j).value) : null;
    if (n !== null) R.mudar(rasc, 'alerta', a, 'dias', n);
    repintar(alvo);
  });
}

function abrirMensagem(m, alvo) {
  const passos = v('mensagem', m, 'textos');
  const veem = v('mensagem', m, 'perfis') || [];
  if (m.fixa) {
    janela(`<h2 id="j-t">${esc(m.nome)}</h2><p>${esc(m.textos[0].texto)}</p><p class="apoio">Aceite obrigatório. Não muda por aqui.</p><form method="dialog" class="pe"><button>Fechar</button></form>`);
    return;
  }
  const j = janela(`<h2 id="j-t">${esc(m.nome)}</h2><p class="apoio">Aparece ${esc(R.quando(m))}${m.vezes ? `, até ${plural(m.vezes, 'vez', 'vezes')} por pessoa` : ''}.</p>
    <form method="dialog"><label class="opcao"><input type="checkbox" id="m-on"${v('mensagem', m, 'ligado') ? ' checked' : ''}>Ligada</label>
    ${passos.map((t, i) => `<fieldset class="passo">${passos.length > 1 ? `<legend>Passo ${i + 1} de ${passos.length}</legend>` : ''}<label class="campo" for="m-t${i}">Título</label><input id="m-t${i}" maxlength="120" required value="${esc(t.titulo)}">
      <label class="campo" for="m-x${i}">Texto</label><textarea id="m-x${i}" rows="4" maxlength="600" required>${esc(t.texto)}</textarea></fieldset>`).join('')}
    <fieldset class="passo"><legend>Quem vê</legend>${Object.entries(R.VEEM).map(([k, n]) => `<label class="opcao"><input type="checkbox" data-perfil="${k}"${veem.includes(k) ? ' checked' : ''}>${n}</label>`).join('')}</fieldset>
    <div class="pe"><button class="principal" value="ok">Aplicar</button><button value="x" formnovalidate>Cancelar</button></div></form>`, (r, w) => {
    if (r !== 'ok') return;
    R.mudar(rasc, 'mensagem', m, 'ligado', $('#m-on', w).checked);
    R.mudar(rasc, 'mensagem', m, 'textos', m.textos.map((t, i) => ({ ...t, titulo: $(`#m-t${i}`, w).value.trim(), texto: $(`#m-x${i}`, w).value.trim() })));
    R.mudar(rasc, 'mensagem', m, 'perfis', R.trocarPerfis(m.perfis || [], [...w.querySelectorAll('[data-perfil]:checked')].map((x) => x.dataset.perfil)));
    repintar(alvo);
  });
  const conferir = () => {
    m.textos.forEach((t, i) => $(`#m-x${i}`, j).setCustomValidity(R.erroTexto(t, $(`#m-t${i}`, j).value, $(`#m-x${i}`, j).value)));
    $('[data-perfil]', j).setCustomValidity($('[data-perfil]:checked', j) ? '' : 'Escolha pelo menos um perfil.');
  };
  $('form', j).addEventListener('input', conferir);
  conferir();
}

const pendentes = () => [...rasc].map(([k, novo]) => { const [g, c] = k.split('|'); return { g, r: achar(g, c), novo }; }).filter((m) => m.r);

function revisar(alvo) {
  const l = pendentes();
  janela(`<h2 id="j-t">Revisar ${plural(l.length, 'mudança', 'mudanças')}</h2><ul class="simples">${l.map((m) => `<li><b>${esc(m.r.nome)}</b><br>${R.diferencas(m.r, m.novo).map(esc).join('<br>')}<br><small>${R.efeito(m.g, m.r, m.novo)}</small></li>`).join('')}</ul>
    <form method="dialog"><label class="campo" for="r-motivo">Motivo</label><input id="r-motivo" maxlength="200" required placeholder="Fica no histórico">
    <div class="pe"><button class="principal" value="ok">Gravar</button><button value="x" formnovalidate>Cancelar</button></div></form>`, (r, j) => { if (r === 'ok') executar(l, $('#r-motivo', j).value.trim(), alvo); });
}

// Uma por vez: a que falhar continua no rascunho.
async function executar(l, motivo, alvo, voltando = false) {
  if (gravando || !l.length) return;
  gravando = true;
  avisar('Gravando.');
  const feitas = [];
  const erros = [];
  for (const m of l) {
    const antes = Object.fromEntries(Object.keys(m.novo).map((c) => [c, m.r[c]]));
    try {
      await gravar('fn_regra_definir', { p_grupo: m.g, p_codigo: m.r.codigo, p_valores: m.novo, p_motivo: motivo });
      feitas.push({ g: m.g, codigo: m.r.codigo, novo: antes });
      rasc.delete(`${m.g}|${m.r.codigo}`);
    } catch (e) { erros.push(`${m.r.nome}: ${e.message}`); }
  }
  gravando = false;
  desfazer = voltando || !feitas.length ? null : feitas;
  marcados.clear();
  try { await buscar(); } catch { erros.push('Não consegui reler as regras'); }
  if (location.hash === '#regras') pintar(alvo);
  avisar(erros.length ? `${feitas.length} gravadas. Falhou: ${erros.join('. ')}` : voltando ? 'Desfeito.' : `${plural(feitas.length, 'mudança gravada', 'mudanças gravadas')}.`);
}

export function acaoRegras(alvo, el) {
  if (!d || gravando) return;
  const { a, p, f, k2 } = el.dataset;
  if (f === 'marca') { marcados[el.checked ? 'add' : 'delete'](el.value); $('#barra-regras', alvo).innerHTML = barra(); }
  else if (f === 'modo') {
    R.mudar(rasc, 'conciliacao', achar('conciliacao', p), 'modo', el.value);
    repintar(alvo);
    alvo.querySelector(`select[data-p="${p}"]`)?.focus({ preventScroll: true });
  } else if (a === 'parte') { parte = p; busca = ''; marcados.clear(); pintar(alvo); }
  else if (a === 'alerta') abrir(achar('alerta', p), alvo);
  else if (a === 'fiscal') abrirFiscal(p, janela, () => { if (parte === 'fiscal' && $('#lista-regras', alvo)) pintar(alvo); });
  else if (a === 'mensagem') abrirMensagem(achar('mensagem', p), alvo);
  else if (a === 'lote') {
    for (const c of marcados) R.mudar(rasc, 'alerta', achar('alerta', c), k2, k2 === 'ligado' ? !!p : p);
    marcados.clear();
    repintar(alvo);
  } else if (a === 'revisar') revisar(alvo);
  else if (a === 'descartar') { rasc.clear(); repintar(alvo); }
  else if (a === 'desfazer') executar(desfazer.map((x) => ({ g: x.g, r: achar(x.g, x.codigo), novo: x.novo })), 'Desfeito no console', alvo, true);
}
