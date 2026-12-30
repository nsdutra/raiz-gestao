// VERSÃO: v1.5.0 (29/12/2026)
import { apagarArquivos, copiarArquivos, gravar, ler, trocarLinksAntigos } from '../banco.js';
import { FILTROS, PLANOS, RAMOS, RAMOS_PLANO, massas, novaEmpresa, passa, planejar, situacao } from '../empresas.js';
import { diaLocal } from '../sessoes.js';
import { abrirConvites, carregarFicha } from './ficha.js';
import { $, avisar, ddmm, esc, espera, falha, plural } from '../ui.js';

let lista = [];
let antigos = [];
let hoje = '';
let filtro = 'todas';
let marcadas = new Set();
let desfazer = null;

const data = (d) => (d ? `${ddmm(d)}/${d.slice(2, 4)}` : 'sem validade');
const ACOES = { prorrogar: 'Prorrogar', suspender: 'Suspender', reativar: 'Reativar', teste: 'Marcar como teste', cliente: 'Marcar como cliente' };

const linha = (e) => {
  const s = situacao(e, hoje);
  return `<li class="empresa"><label class="marca"><input type="checkbox" data-f="marca" value="${esc(e.id)}" aria-label="Selecionar ${esc(e.nome)}"${marcadas.has(e.id) ? ' checked' : ''}></label>
    <button class="nome" data-a="abrir" data-p="${esc(e.id)}">${esc(e.nome)}<small>${e.massa ? `Matriz de massa: ${RAMOS[e.massa]}. ` : e.teste ? 'Teste. ' : ''}${e.licenca ? `${esc(e.licenca.plano)}, ${data(e.licenca.expira)}. ` : ''}${e.ultimo_uso ? `Uso em ${ddmm(e.ultimo_uso)}` : 'Nunca usou'}</small></button>
    <span class="etiqueta ${s.tom}">${s.nome}</span></li>`;
};

function pintar(alvo) {
  const l = lista.filter((e) => passa(e, filtro, hoje));
  const vencidas = lista.filter((e) => passa(e, 'vencidas', hoje)).length;
  marcadas = new Set([...marcadas].filter((id) => lista.some((e) => e.id === id)));
  alvo.innerHTML = `<h1>${vencidas ? plural(vencidas, 'vencida', 'vencidas') : plural(lista.length, 'empresa', 'empresas')}</h1>
    <p><button class="principal" data-a="nova">Nova empresa</button> <button data-a="convites">Convites</button></p>
    ${antigos.length ? `<p>${plural(antigos.length, 'documento com link antigo', 'documentos com link antigo')}. <button class="texto" data-a="links">Cancelar links</button></p>` : ''}
    <div class="fichas" role="group" aria-label="Filtro">${Object.entries(FILTROS).map(([k, n]) => `<button data-a="filtro" data-p="${k}" aria-pressed="${k === filtro}">${n} ${lista.filter((e) => passa(e, k, hoje)).length}</button>`).join('')}</div>
    ${desfazer ? `<p>${plural(desfazer.length, 'empresa alterada', 'empresas alteradas')}. <button class="texto" data-a="desfazer">Desfazer</button></p>` : ''}
    ${l.length ? `<p><button class="texto" data-a="todas">${l.every((e) => marcadas.has(e.id)) ? 'Desmarcar' : 'Selecionar'} todas</button></p><ul class="lista">${l.map(linha).join('')}</ul>` : '<p>Nenhuma empresa neste filtro.</p>'}
    ${marcadas.size ? `<div class="lote" role="region" aria-label="Ações em lote"><b>${plural(marcadas.size, 'selecionada', 'selecionadas')}</b><div>${Object.entries(ACOES).map(([k, n]) => `<button data-a="lote" data-p="${k}">${n}</button>`).join('')}</div></div>` : ''}`;
}

async function buscar() {
  hoje = diaLocal(new Date());
  // Sem a lista de links, a tela de empresas continua funcionando.
  [lista, antigos] = await Promise.all([ler('fn_empresas_painel'), ler('fn_links_antigos').catch(() => [])]);
}

export async function telaEmpresas(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Empresas</h1>${espera('Lendo')}`;
  desfazer = null;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Empresas</h1>${falha('as empresas', e)}`; }
}

const ajustar = (e, expira, status, motivo) => gravar('fn_gestao_licenca_ajustar', {
  p_licenca_id: e.licenca.id, p_nova_expiracao: expira, p_status: status, p_motivo: motivo, p_novo_plano_codigo: null, p_limpar_expiracao: expira === null,
});

const aplicar = (x, motivo) => ('teste' in x
  ? gravar('fn_empresa_teste_definir', { p_cliente_id: x.e.id, p_teste: x.teste, p_motivo: motivo })
  : ajustar(x.e, x.expira, x.status, motivo));

const volta = (x) => ('teste' in x ? { e: x.e, teste: !x.teste } : { e: x.e, expira: x.e.licenca.expira, status: x.e.licenca.status });

const muda = (x) => (x.pula ? `Fica como está: ${x.pula}`
  : 'teste' in x ? (x.teste ? 'Cliente → teste' : 'Teste → cliente')
    : x.status !== x.e.licenca.status ? (x.status === 'suspenso' ? 'Perde o acesso agora' : 'Volta a ter acesso')
      : `${data(x.e.licenca.expira)} → ${data(x.expira)}`);

async function executar(planos, motivo, alvo) {
  const feitos = [];
  const erros = [];
  for (const x of planos) {
    try { await aplicar(x, motivo); feitos.push(volta(x)); } catch (e) { erros.push(`${x.e.nome}: ${e.message}`); }
  }
  try { await buscar(); } catch { erros.push('Não consegui reler a lista'); }
  desfazer = feitos.length ? feitos : null;
  marcadas.clear();
  pintar(alvo);
  avisar(erros.length ? `${feitos.length} feitas. Falhou: ${erros.join('. ')}` : `${plural(feitos.length, 'empresa alterada', 'empresas alteradas')}.`);
}

function janela(html, aoFechar) {
  const d = $('#janela');
  d.innerHTML = html;
  d.returnValue = '';
  d.onclose = () => aoFechar?.(d.returnValue, d);
  d.showModal();
  return d;
}

function confirmarLote(acao, empresas, alvo) {
  let planos = planejar(acao, empresas, hoje);
  const itens = () => planos.map((x) => `<li><b>${esc(x.e.nome)}</b><small>${esc(muda(x))}</small></li>`).join('');
  const d = janela(`<h2 id="j-t">${ACOES[acao]}</h2><form method="dialog">
    ${acao === 'prorrogar' ? '<label class="campo" for="dias">Por quanto tempo</label><select id="dias"><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">1 ano</option></select>' : ''}
    <ul class="antes">${itens()}</ul><label class="campo" for="motivo">Motivo</label><input id="motivo" maxlength="120" required placeholder="Fica no registro">
    <div class="pe"><button class="principal" value="ok">${ACOES[acao]}</button><button value="x" formnovalidate>Cancelar</button></div></form>`, (r, dd) => {
    const validos = planos.filter((x) => !x.pula);
    if (r === 'ok' && validos.length) executar(validos, $('#motivo', dd).value.trim(), alvo);
  });
  $('#dias', d)?.addEventListener('change', (ev) => { planos = planejar(acao, empresas, hoje, Number(ev.target.value)); $('.antes', d).innerHTML = itens(); });
}

function abrir(e, alvo) {
  const s = situacao(e, hoje);
  janela(`<h2 id="j-t">${esc(e.nome)}</h2><p><span class="etiqueta ${s.tom}">${s.nome}</span> ${e.massa ? `Matriz de massa: ${RAMOS[e.massa]}` : e.teste ? 'Empresa de teste' : ''}</p>
    <ul class="simples"><li>Plano: ${esc(e.licenca?.plano || 'nenhum')}, ${data(e.licenca?.expira)}</li>
    <li>${plural(e.ativos, 'ativo', 'ativos')}, ${plural(e.contratos, 'contrato', 'contratos')}, ${plural(e.pessoas, 'pessoa', 'pessoas')}</li><li>${e.ultimo_uso ? `Último uso em ${data(e.ultimo_uso)}` : 'Ninguém usou ainda'}</li><li>Cliente desde ${data(e.desde)}</li></ul>
    <div class="fichas"><button data-a="uma" data-k2="prorrogar" data-p="${esc(e.id)}">Prorrogar</button>
    ${e.licenca?.status === 'ativo' ? (e.matriz ? '' : `<button data-a="uma" data-k2="suspender" data-p="${esc(e.id)}">Suspender</button>`) : `<button data-a="uma" data-k2="reativar" data-p="${esc(e.id)}">Reativar</button>`}
    ${e.matriz || e.massa ? '' : `<button data-a="uma" data-k2="${e.teste ? 'cliente' : 'teste'}" data-p="${esc(e.id)}">${e.teste ? 'Marcar como cliente' : 'Marcar como teste'}</button>`}
    ${e.teste && !e.matriz ? `<button data-a="massa" data-p="${esc(e.id)}">Matriz de massa</button>` : ''}
    ${e.teste && !e.matriz && !e.massa ? `<button class="perigo" data-a="excluir" data-p="${esc(e.id)}">Excluir</button>` : ''}</div>
    ${e.massa ? '<p class="apoio">Matriz de massa não pode ser excluída.</p>' : e.teste ? '' : '<p class="apoio">Só empresa de teste pode ser excluída.</p>'}
    <div id="ficha-mais"></div><form method="dialog" class="pe"><button>Fechar</button></form>`);
  // A lista atrás da janela só é relida quando algo muda.
  carregarFicha(e, $('#ficha-mais'), async () => { try { await buscar(); pintar(alvo); } catch { /* a ficha já mostra o que foi gravado */ } });
}

function criar(alvo) {
  const op = (o, s) => Object.entries(o).map(([k, n]) => `<option value="${k}"${k === s ? ' selected' : ''}>${n}</option>`).join('');
  const d = janela(`<h2 id="j-t">Nova empresa</h2><form id="f-nova" autocomplete="off">
    <label class="campo" for="n-base">Começar com</label><select id="n-base"><option value="">Empresa em branco</option>${massas(lista).map((m) => `<option value="${esc(m.valor)}">${esc(m.nome)}</option>`).join('')}</select>
    <label class="campo" for="n-nome">Nome da empresa</label><input id="n-nome" maxlength="120" required>
    <label class="campo" for="n-resp">Responsável</label><input id="n-resp" maxlength="120" required>
    <div class="so-nova"><label class="campo" for="n-fone">WhatsApp (opcional)</label><input id="n-fone" type="tel" maxlength="20">
    <label class="campo" for="n-email">E-mail (opcional)</label><input id="n-email" type="email" maxlength="120">
    <fieldset class="ramos"><legend>Ramos</legend>${Object.entries(RAMOS_PLANO).map(([k, n]) => `<label><input type="checkbox" name="ramo" value="${k}">${n}</label>`).join('')}</fieldset>
    <label class="campo" for="n-plano">Plano</label><select id="n-plano">${op(PLANOS, 'patrimonio')}</select></div>
    <label class="campo" for="n-dias">Validade</label><select id="n-dias"><option value="30">30 dias</option><option value="90">90 dias</option><option value="365" selected>1 ano</option><option value="">Sem validade</option></select>
    <label class="opcao so-nova"><input type="checkbox" id="n-teste">Empresa de teste</label>
    <p id="erro-nova" role="alert"></p>
    <div class="pe"><button class="principal" id="b-criar">Criar</button><button type="button" id="b-desiste">Cancelar</button></div></form>`);
  $('#n-base', d).addEventListener('change', (ev) => $('#f-nova', d).classList.toggle('copia', !!ev.target.value));
  $('#b-desiste', d).addEventListener('click', () => d.close());
  $('#f-nova', d).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = $('#b-criar', d);
    if (b.disabled) return;
    const v = (id) => $(id, d).value;
    try {
      const p = novaEmpresa({
        matriz: v('#n-base'), nome: v('#n-nome'), responsavel: v('#n-resp'), whatsapp: v('#n-fone'), email: v('#n-email'), plano: v('#n-plano'), dias: v('#n-dias'),
        ramos: [...d.querySelectorAll('[name=ramo]:checked')].map((x) => x.value), teste: $('#n-teste', d).checked,
      }, lista, hoje);
      b.disabled = true;
      $('#erro-nova', d).textContent = '';
      const r = await gravar(p.p_matriz ? 'fn_empresa_copiar' : 'fn_empresa_criar', p);
      let nota = `${p.p_nome} criada.`;
      if (p.p_matriz) {
        b.textContent = 'Copiando arquivos';
        const falhas = await copiarArquivos(r.arquivos);
        nota = `${p.p_nome} criada: ${plural(r.resumo.ativos, 'ativo', 'ativos')}, ${plural(r.resumo.contratos, 'contrato', 'contratos')}.${falhas ? ` ${plural(falhas, 'arquivo não foi copiado', 'arquivos não foram copiados')}.` : ''}`;
      }
      d.close();
      filtro = 'todas';
      avisar(nota);
    } catch (x) { $('#erro-nova', d).textContent = x.message; b.disabled = false; return; }
    try { await buscar(); pintar(alvo); } catch { avisar('Empresa criada. Atualize para ver a lista.'); }
  });
}

function definirMassa(e, alvo) {
  const dona = (r) => lista.find((x) => x.massa === r && x.id !== e.id);
  janela(`<h2 id="j-t">Matriz de massa</h2><p>${esc(e.nome)}</p><form method="dialog"><label class="campo" for="ramo">Ramo</label>
    <select id="ramo"><option value="">Nenhum</option>${Object.entries(RAMOS).map(([k, n]) => `<option value="${k}"${e.massa === k ? ' selected' : ''}${dona(k) ? ' disabled' : ''}>${n}${dona(k) ? ` (${esc(dona(k).nome)})` : ''}</option>`).join('')}</select>
    <div class="pe"><button class="principal" value="ok">Salvar</button><button value="x">Cancelar</button></div></form>`, async (v, dd) => {
    const ramo = $('#ramo', dd).value || null;
    if (v !== 'ok' || ramo === (e.massa || null)) return;
    try {
      await gravar('fn_massa_matriz_definir', { p_cliente_id: e.id, p_ramo: ramo });
      await buscar();
      pintar(alvo);
      avisar(ramo ? `Matriz de ${RAMOS[ramo]} definida.` : 'Deixou de ser matriz.');
    } catch (x) { avisar(x.message); }
  });
}

function cancelarLinks(alvo) {
  const d = janela(`<h2 id="j-t">Cancelar links antigos</h2><p>${plural(antigos.length, 'documento muda', 'documentos mudam')} de lugar. Os links já enviados param de abrir. No app e no robô, nada muda.</p>
    <p id="erro-links" role="status"></p><div class="pe"><button class="principal" id="b-links">Cancelar links</button><button id="b-volta">Voltar</button></div>`);
  const trava = (ev) => ev.preventDefault();
  $('#b-volta', d).addEventListener('click', () => d.close());
  $('#b-links', d).addEventListener('click', async () => {
    const total = antigos.length;
    $('#b-links', d).disabled = true;
    $('#b-volta', d).disabled = true;
    d.addEventListener('cancel', trava);
    const falhas = await trocarLinksAntigos(antigos, (n) => { $('#erro-links', d).textContent = `${n} de ${total}. Não feche esta tela.`; });
    d.removeEventListener('cancel', trava);
    d.close();
    avisar(falhas ? `${total - falhas} de ${total} cancelados. Toque de novo para tentar o resto.` : 'Links antigos cancelados.');
    try { await buscar(); pintar(alvo); } catch { avisar('Atualize para ver a lista.'); }
  });
}

async function excluir(e, alvo) {
  let r;
  try { r = await gravar('fn_apagar_empresa_completa', { p_cliente_id: e.id, p_simular: true }); } catch (x) { avisar(x.message); return; }
  const d = janela(`<h2 id="j-t">Excluir ${esc(e.nome)}</h2><p><b>Não dá para desfazer.</b> Some tudo isto:</p>
    <ul class="simples">${[['ativos', 'ativos'], ['contratos', 'contratos'], ['lancamentos', 'lançamentos'], ['documentos', 'documentos'], ['controles', 'controles'], ['pessoas', 'pessoas'], ['arquivos', 'arquivos'], ['logins', 'logins']].map(([k, n]) => `<li>${Number(r[k] || 0)} ${n}</li>`).join('')}</ul>
    <form method="dialog"><label class="campo" for="conf">Digite o nome da empresa</label><input id="conf" autocomplete="off">
    <div class="pe"><button class="perigo" value="ok" id="b-exc" disabled>Excluir de vez</button><button value="x">Cancelar</button></div></form>`, async (v, dd) => {
    if (v !== 'ok' || $('#conf', dd).value.trim() !== e.nome) return;
    try {
      await gravar('fn_apagar_empresa_completa', { p_cliente_id: e.id, p_simular: false });
      let nota = 'Empresa excluída.';
      try { await apagarArquivos(e.id); } catch (x) { nota = `Empresa excluída, mas sobraram arquivos ou logins: ${x.message}`; }
      desfazer = null;
      marcadas.delete(e.id);
      await buscar();
      pintar(alvo);
      avisar(nota);
    } catch (x) { avisar(`Nada foi excluído. ${x.message}`); }
  });
  $('#conf', d).addEventListener('input', (ev) => { $('#b-exc', d).disabled = ev.target.value.trim() !== e.nome; });
}

export function acaoEmpresas(alvo, el) {
  const { a, p, f } = el.dataset;
  const e = lista.find((x) => x.id === p);
  if (f === 'marca') {
    marcadas[el.checked ? 'add' : 'delete'](el.value);
    pintar(alvo);
    $(`input[value="${el.value}"]`, alvo)?.focus();
  } else if (a === 'nova') criar(alvo); else if (a === 'links') cancelarLinks(alvo); else if (a === 'convites') abrirConvites(janela); else if (a === 'filtro') { filtro = p; marcadas.clear(); pintar(alvo); } else if (a === 'todas') {
    const l = lista.filter((x) => passa(x, filtro, hoje));
    const tudo = l.every((x) => marcadas.has(x.id));
    marcadas = new Set(tudo ? [] : l.map((x) => x.id));
    pintar(alvo);
  } else if (a === 'lote') confirmarLote(p, lista.filter((x) => marcadas.has(x.id)), alvo);
  else if (a === 'abrir') abrir(e, alvo);
  else if (a === 'uma' || a === 'excluir' || a === 'massa') {
    const d = $('#janela');
    d.onclose = null;
    d.close();
    if (a === 'uma') confirmarLote(el.dataset.k2, [e], alvo); else if (a === 'massa') definirMassa(e, alvo); else excluir(e, alvo);
  } else if (a === 'desfazer') {
    const l = desfazer;
    executar(l, 'Desfeito no console', alvo).then(() => { desfazer = null; pintar(alvo); });
  }
}
