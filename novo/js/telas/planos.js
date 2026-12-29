// VERSÃO: v1.0.0 (28/12/2026)
import { gravar, ler } from '../banco.js';
import * as R from '../planos.js';
import { chaveDe } from '../pessoas.js';
import { $, avisar, esc, espera, falha, plural } from '../ui.js';

const TODOS = R.NOMES_TEMAS;
const VISOES = {
  'Limites dos planos': { cols: ['essencial', 'patrimonio', 'plus', 'Premium'], temas: ['Limites de uso'], funcs: [], so: false },
  'Funções dos perfis': { cols: ['admin', 'operador', 'consulta'], temas: TODOS.slice(0, -1), funcs: [], so: true },
  'Plus x Premium': { cols: ['plus', 'Premium'], temas: TODOS, funcs: [], so: true },
  'Plano e perfil juntos': { cols: ['plus', 'Premium', 'admin', 'operador'], temas: ['Financeiro', 'Contratos e minutas'], funcs: [], so: false },
};
const CHAVE = 'raiz-gestao.visoes-planos';
let minhas = {};
try { minhas = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { /* sem armazenamento: começa sem visões suas */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(minhas)); } catch { /* vale só agora */ } };

let cat = null;
let visao = 'Limites dos planos';
let v = structuredClone(VISOES[visao]);
let busca = '';
let conferir = false;
let desfazer = null;
let gravando = false;
const fechados = new Set();
const mud = new Map(); // "coluna|função" → estado novo

const col = (c) => cat.colunas[c];
const colunas = () => v.cols.map(col).filter(Boolean);
const estado = (c, f) => mud.get(`${c.id}|${f.codigo}`) ?? R.original(c, f);
function mudar(c, f, x) {
  const k = `${c.id}|${f.codigo}`;
  if (R.mesmo(x, R.original(c, f))) mud.delete(k); else mud.set(k, x);
}
const escolhida = (f) => v.temas.includes(f.tema) || v.funcs.includes(f.codigo);
const linhas = () => cat.funcoes.filter((f) => (conferir ? R.conferir(f) : escolhida(f) && (!v.so || R.difere(f, colunas(), estado))) && (!busca || chaveDe(`${f.nome} ${f.codigo}`).includes(chaveDe(busca))));
const quantos = (c) => (c.plano ? plural(c.usam, 'empresa', 'empresas') : plural(c.usam, 'pessoa', 'pessoas'));
const curto = () => innerWidth < 561;

function celula(c, f) {
  const x = estado(c, f);
  const td = `<td${mud.has(`${c.id}|${f.codigo}`) ? ' class="mudou"' : ''}>`;
  const q = `data-c="${esc(c.id)}" data-fn="${esc(f.codigo)}"`;
  const nome = `${esc(f.nome)}, ${esc(c.nome)}`;
  if (f.temLimite && c.plano && x.on) {
    const sem = R.semLimite(x);
    return `${td}<input data-f="lim" ${q} inputmode="numeric" aria-label="Limite: ${nome}" value="${sem ? '' : x.lim}" placeholder="${curto() ? 'livre' : 'sem limite'}">${sem ? '' : `<input class="aviso${R.invalido(x) ? ' erro' : ''}" data-f="av" ${q} inputmode="numeric" aria-label="Avisar em: ${nome}" value="${x.av ?? ''}" placeholder="–">`}</td>`;
  }
  return `${td}<button class="lig ${x.on ? 'on' : 'off'}" data-a="ligar" ${q}${c.pode ? '' : ' disabled'} aria-label="${nome}: ${x.on ? 'ligado' : 'desligado'}">${x.on ? '✓<span> Ligado</span>' : '–<span> Desligado</span>'}</button></td>`;
}

function tabela() {
  const l = linhas();
  const cs = colunas();
  if (!cs.length) return '<p>Escolha pelo menos uma coluna.</p>';
  if (!l.length) return `<p>${conferir ? 'Nada para conferir.' : v.so ? 'Nenhuma diferença entre essas colunas.' : 'Nenhuma função nesta lista.'}</p>`;
  const cab = cs.map((c) => `<th scope="col"${c.plano ? '' : ' class="perfil"'}>${esc(c.nome)}<small>${quantos(c)}</small></th>`).join('');
  const corpo = TODOS.map((t) => {
    const g = l.filter((f) => f.tema === t);
    if (!g.length) return '';
    const fechado = fechados.has(t) && !busca;
    return `<tr class="tema"><th scope="rowgroup"><button data-a="tema" data-t="${esc(t)}" aria-expanded="${!fechado}">${fechado ? '▸' : '▾'} ${esc(t)} <b>${g.length}</b></button></th>${cs.map(() => '<td></td>').join('')}</tr>${fechado ? '' : g.map((f) => `<tr${R.difere(f, cs, estado) ? ' class="dif"' : ''}><th scope="row"><button class="nome" data-a="funcao" data-fn="${esc(f.codigo)}">${esc(f.nome)}${R.unidade(f) ? ' <small>(MB)</small>' : ''}</button></th>${cs.map((c) => celula(c, f)).join('')}</tr>`).join('')}`;
  }).join('');
  return `<div class="quadro" tabindex="0" role="region" aria-label="Comparação"><table><thead><tr><th scope="col">Função</th>${cab}</tr></thead><tbody>${corpo}</tbody></table></div>`;
}

const barraMudancas = () => (mud.size ? `<div class="lote" role="region" aria-label="Mudanças"><b>${plural(mud.size, 'mudança', 'mudanças')} sem gravar</b><div><button data-a="revisar">Revisar</button><button data-a="descartar">Descartar</button></div></div>`
  : desfazer ? `<p>${plural(desfazer.length, 'mudança gravada', 'mudanças gravadas')}. <button class="texto" data-a="desfazer">Desfazer</button></p>` : '');
const resumoLinhas = () => [...v.temas, ...v.funcs.map((c) => cat.porCodigo.get(c)?.nome).filter(Boolean)].join(', ') || 'nada escolhido';

// Redesenha só a tabela e a barra, sem perder o lugar da rolagem.
function repintar(alvo) {
  const q = $('.quadro', alvo);
  const lugar = q ? [q.scrollLeft, q.scrollTop] : [0, 0];
  $('#comparacao', alvo).innerHTML = tabela();
  $('#mudancas', alvo).innerHTML = barraMudancas();
  const n = $('.quadro', alvo);
  if (n) [n.scrollLeft, n.scrollTop] = lugar;
}

function pintar(alvo) {
  const nConf = cat.funcoes.filter(R.conferir).length;
  alvo.innerHTML = `<h1>Planos e perfis</h1>
    <div class="fichas" role="group" aria-label="Visões">${[...Object.keys(VISOES), ...Object.keys(minhas)].map((k) => `<button data-a="visao" data-t="${esc(k)}" aria-pressed="${k === visao && !conferir}">${esc(k)}</button>`).join('')}${nConf ? `<button data-a="conferir" aria-pressed="${conferir}">Conferir ${nConf}</button>` : ''}</div>
    <div class="escolhas"><button data-a="colunas">Colunas: ${colunas().length}<small>${esc(colunas().map((c) => c.nome).join(', ') || 'nenhuma')}</small></button>
      <button data-a="linhas"${conferir ? ' disabled' : ''}>Linhas: ${conferir ? nConf : cat.funcoes.filter(escolhida).length}<small>${conferir ? 'só as para conferir' : esc(resumoLinhas())}</small></button></div>
    <div class="barra-f"><input type="search" id="busca-funcao" placeholder="Buscar função" aria-label="Buscar função" value="${esc(busca)}">${conferir ? '' : `<button data-a="so" aria-pressed="${v.so}">Só diferenças</button>`}
      ${visao || conferir ? '' : '<button class="texto" data-a="salvar">Salvar esta visão</button>'}${minhas[visao] && !conferir ? '<button class="texto" data-a="apagar">Apagar visão</button>' : ''}</div>
    ${conferir ? '<p class="apoio">Funções que nenhum perfil de empresa pode usar, ou que não estão em plano nenhum. Pode ser de propósito.</p>' : ''}
    <div id="comparacao">${tabela()}</div><div id="mudancas">${barraMudancas()}</div>
    <p class="apoio">Ponto cobre: a linha tem diferença. No limite, em cima é o máximo e embaixo é quando avisar. Vazio é sem limite; zero desliga. Toque no nome da função para ver mais.</p>`;
  $('#busca-funcao', alvo).addEventListener('input', (ev) => { busca = ev.target.value; repintar(alvo); });
}

const buscar = async () => { cat = R.montar(await ler('fn_planos_perfis_painel')); };

export async function telaPlanos(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Planos e perfis</h1>${espera('Lendo')}`;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Planos e perfis</h1>${falha('os planos', e)}`; }
}

function janela(html, aoFechar) {
  const d = $('#janela');
  d.onclose = null;
  if (d.open) d.close();
  d.innerHTML = html;
  d.returnValue = '';
  d.onclose = () => aoFechar?.(d.returnValue, d);
  d.showModal();
  return d;
}
const PE = (ok, trava = '') => `<div class="pe"><button class="principal" value="ok"${trava}>${ok}</button><button value="x" formnovalidate>Cancelar</button></div>`;
const minha = () => { visao = ''; conferir = false; };

function escolherColunas(alvo) {
  const d = janela(`<h2 id="j-t">O que ver lado a lado</h2><form method="dialog">${cat.grupos.map(([g, l], i) => `<div class="grupo"><h3>${g}</h3><button type="button" class="texto" data-g="${i}">todos</button></div>${l.map((c) => `<label class="op"><input type="checkbox" value="${esc(c)}"${v.cols.includes(c) ? ' checked' : ''}><span>${esc(col(c).nome)}<small>${quantos(col(c))}</small></span></label>`).join('')}`).join('')}${PE('Comparar')}</form>`, (r, x) => {
    if (r !== 'ok') return;
    const m = new Set([...x.querySelectorAll('input:checked')].map((i) => i.value));
    v.cols = cat.ordem.filter((c) => m.has(c));
    visao = '';
    pintar(alvo);
  });
  for (const b of d.querySelectorAll('[data-g]')) {
    b.addEventListener('click', () => {
      const l = [...d.querySelectorAll('input')].filter((i) => cat.grupos[b.dataset.g][1].includes(i.value));
      const todos = l.every((i) => i.checked);
      for (const i of l) i.checked = !todos;
    });
  }
}

function escolherLinhas(alvo) {
  const temas = TODOS.map((t) => [t, cat.funcoes.filter((f) => f.tema === t)]);
  const d = janela(`<h2 id="j-t">O que listar</h2><p>Marque um tema inteiro, ou abra e escolha só algumas funções.</p><form method="dialog"><button type="button" class="texto" id="tudo">Marcar ou desmarcar tudo</button>
    ${temas.map(([t, g], i) => (g.length ? `<div class="linha-t"><input type="checkbox" data-t="${i}" aria-label="${esc(t)}"><details><summary>${esc(t)} (${g.length})</summary>${g.map((f) => `<label class="op"><input type="checkbox" data-de="${i}" value="${esc(f.codigo)}"${escolhida(f) ? ' checked' : ''}><span>${esc(f.nome)}</span></label>`).join('')}</details></div>` : '')).join('')}${PE('Listar')}</form>`, (r, x) => {
    if (r !== 'ok') return;
    v.temas = [];
    v.funcs = [];
    temas.forEach(([t], i) => {
      const l = [...x.querySelectorAll(`[data-de="${i}"]`)];
      if (l.length && l.every((k) => k.checked)) v.temas.push(t); else v.funcs.push(...l.filter((k) => k.checked).map((k) => k.value));
    });
    minha();
    pintar(alvo);
  });
  const acertar = (i) => {
    const l = [...d.querySelectorAll(`[data-de="${i}"]`)];
    const n = l.filter((k) => k.checked).length;
    const t = d.querySelector(`[data-t="${i}"]`);
    t.checked = n === l.length;
    t.indeterminate = n > 0 && n < l.length;
  };
  for (const t of d.querySelectorAll('[data-t]')) {
    acertar(t.dataset.t);
    t.addEventListener('change', () => { for (const k of d.querySelectorAll(`[data-de="${t.dataset.t}"]`)) k.checked = t.checked; });
  }
  for (const k of d.querySelectorAll('[data-de]')) k.addEventListener('change', () => acertar(k.dataset.de));
  $('#tudo', d).addEventListener('click', () => {
    const l = [...d.querySelectorAll('input')];
    const todos = l.every((k) => k.checked);
    for (const k of l) { k.checked = !todos; k.indeterminate = false; }
  });
}

// Detalhe da função: o que não cabe na tabela.
function detalhe(f, alvo) {
  const planos = colunas().filter((c) => c.plano && estado(c, f).on);
  const opcoes = (l, atual, vazio) => `${vazio ? `<option value="">${vazio}</option>` : ''}${l.map(([k, t]) => `<option value="${esc(k)}"${k === atual ? ' selected' : ''}>${esc(t)}</option>`).join('')}`;
  const sugeridos = (c) => cat.ordem.filter((k) => col(k).plano && k !== c.id).map((k) => [k, col(k).nome]);
  const quem = (plano) => cat.ordem.map(col).filter((c) => c.plano === plano && estado(c, f).on).map((c) => c.nome).join(', ') || 'nenhum';
  const edita = f.temLimite && planos.length;
  janela(`<h2 id="j-t">${esc(f.nome)}</h2><p>${esc(f.descricao || '')}</p><ul class="simples"><li>Tema: ${esc(f.tema)}</li><li>Código: ${esc(f.codigo)}</li><li>Planos: ${esc(quem(true))}</li><li>Perfis: ${esc(quem(false))}</li></ul>
    <form method="dialog">${edita ? planos.map((c) => { const x = estado(c, f); return `<h3 class="tambem">${esc(c.nome)}</h3><label class="campo" for="cat-${esc(c.id)}">Como conta</label><select id="cat-${esc(c.id)}" data-cat="${esc(c.id)}">${opcoes(cat.categorias.map((k) => [k.id, k.nome]), x.cat, x.cat ? '' : 'Não definido')}</select>
      <label class="campo" for="ups-${esc(c.id)}">Plano sugerido ao chegar no limite</label><select id="ups-${esc(c.id)}" data-ups="${esc(c.id)}">${opcoes(sugeridos(c), x.ups, 'Nenhum')}</select>`; }).join('') + PE('Aplicar') : '<div class="pe"><button>Fechar</button></div>'}</form>`, (r, d) => {
    if (r !== 'ok') return;
    for (const c of planos) {
      const x = estado(c, f);
      mudar(c, f, { ...x, cat: d.querySelector(`[data-cat="${c.id}"]`).value || null, ups: d.querySelector(`[data-ups="${c.id}"]`).value || null });
    }
    repintar(alvo);
  });
}

const lista = () => [...mud].map(([k, x]) => { const i = k.indexOf('|'); return { c: col(k.slice(0, i)), f: cat.porCodigo.get(k.slice(i + 1)), x }; }).filter((m) => m.c && m.f);
const extras = (a, b) => [b.on && a.on && (a.cat ?? null) !== (b.cat ?? null) && `Conta por: ${cat.categorias.find((k) => k.id === b.cat)?.nome || 'não definido'}`,
  b.on && (a.ups ?? null) !== (b.ups ?? null) && `Plano sugerido: ${b.ups ? col(b.ups)?.nome || b.ups : 'nenhum'}`].filter(Boolean);

function revisar(alvo) {
  const l = lista();
  const erro = l.some((m) => R.invalido(m.x));
  const cs = cat.ordem.map(col).filter((c) => l.some((m) => m.c === c));
  janela(`<h2 id="j-t">Revisar ${plural(l.length, 'mudança', 'mudanças')}</h2>${cs.map((c) => `<h3 class="tambem">${esc(c.nome)}</h3><p class="apoio">Vale na hora para ${quantos(c)}.</p><ul class="simples">${l.filter((m) => m.c === c).map((m) => {
    const a = R.original(c, m.f);
    const nota = R.texto(a, m.f) !== R.texto(m.x, m.f) ? R.alerta(c, m.f) : '';
    return `<li><b>${esc(m.f.nome)}</b>${R.texto(a, m.f) === R.texto(m.x, m.f) ? '' : `<br>${R.texto(a, m.f)} → ${R.texto(m.x, m.f)}`}${extras(a, m.x).map((t) => `<br>${esc(t)}`).join('')}${nota ? `<br><b class="cuidado">${nota}</b>` : ''}${R.invalido(m.x) ? '<br><b class="ruim">O aviso está acima do limite.</b>' : ''}</li>`;
  }).join('')}</ul>`).join('')}<form method="dialog">${PE('Gravar', erro ? ' disabled' : '')}</form>`, (r) => { if (r === 'ok') executar(l, alvo); });
}

// Uma por vez: se alguma falhar, as outras já gravadas valem e a que falhou continua na lista.
async function executar(l, alvo, voltando = false) {
  if (gravando) return;
  gravando = true;
  avisar('Gravando.');
  const feitas = [];
  const erros = [];
  for (const m of l) {
    const antes = R.original(m.c, m.f);
    try { await gravar(...R.chamada(m.c, m.f, m.x)); feitas.push({ c: m.c, f: m.f, x: antes }); mud.delete(`${m.c.id}|${m.f.codigo}`); } catch (e) { erros.push(`${m.f.nome}, ${m.c.nome}: ${e.message}`); }
  }
  gravando = false;
  desfazer = voltando || !feitas.length ? null : feitas;
  try { await buscar(); } catch { erros.push('Não consegui reler a tabela'); }
  if (location.hash === '#planos') pintar(alvo);
  avisar(erros.length ? `${feitas.length} gravadas. Falhou: ${erros.join('. ')}` : voltando ? 'Desfeito.' : `${plural(feitas.length, 'mudança gravada', 'mudanças gravadas')}.`);
}

function salvarVisao(alvo) {
  janela(`<h2 id="j-t">Salvar esta visão</h2><form method="dialog"><label class="campo" for="nome-visao">Nome</label><input id="nome-visao" maxlength="30" required>${PE('Salvar')}</form>`, (r, d) => {
    const n = $('#nome-visao', d).value.trim();
    if (r !== 'ok' || !n) return;
    if (VISOES[n]) { avisar('Esse nome já é de uma visão pronta.'); return; }
    minhas[n] = structuredClone(v);
    visao = n;
    guardar();
    pintar(alvo);
  });
}

export function acaoPlanos(alvo, el) {
  if (!cat || gravando) return;
  const { a, t, c, fn, f: campo } = el.dataset;
  const f = cat.porCodigo.get(fn);
  if (campo) {
    if (!f || !col(c)) return;
    const x = estado(col(c), f);
    const n = Number(el.value.replace(/\D/g, ''));
    mudar(col(c), f, campo === 'lim' ? R.novoLimite(x, el.value, f.semValor) : { ...x, av: n || null });
    // O Tab já levou o foco para outro campo: redesenhar o derrubaria.
    setTimeout(() => {
      const { f: k, c: cc, fn: ff } = document.activeElement?.dataset ?? {};
      repintar(alvo);
      if (k && ff) alvo.querySelector(`[data-f="${k}"][data-c="${cc}"][data-fn="${ff}"]`)?.focus({ preventScroll: true });
    });
  } else if (a === 'visao') { visao = t; v = structuredClone({ ...VISOES, ...minhas }[t]); busca = ''; conferir = false; pintar(alvo); }
  else if (a === 'conferir') { conferir = !conferir; busca = ''; pintar(alvo); }
  else if (a === 'colunas') escolherColunas(alvo);
  else if (a === 'linhas') escolherLinhas(alvo);
  else if (a === 'so') { v.so = !v.so; visao = ''; pintar(alvo); }
  else if (a === 'tema') { fechados[fechados.has(t) ? 'delete' : 'add'](t); repintar(alvo); }
  else if (a === 'funcao') detalhe(f, alvo);
  else if (a === 'ligar') {
    mudar(col(c), f, R.alternar(estado(col(c), f), R.original(col(c), f)));
    repintar(alvo);
    alvo.querySelector(`[data-c="${c}"][data-fn="${fn}"]`)?.focus({ preventScroll: true });
  } else if (a === 'revisar') revisar(alvo);
  else if (a === 'descartar') { mud.clear(); repintar(alvo); }
  else if (a === 'desfazer') executar(desfazer, alvo, true);
  else if (a === 'salvar') salvarVisao(alvo);
  else if (a === 'apagar') { delete minhas[visao]; visao = ''; guardar(); pintar(alvo); }
}
