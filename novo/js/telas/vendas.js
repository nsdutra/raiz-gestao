// VERSÃO: v1.0.0 (29/12/2026)
import { abrirComprovante, gravar, ler } from '../banco.js';
import { diaLocal, somaDias } from '../sessoes.js';
import * as V from '../vendas.js';
import { $, avisar, barra, ddmm, esc, espera, falha, plural } from '../ui.js';

let d = null;
let parte = 'pagamentos';
let gravando = false;

const etiqueta = ([tom, nome]) => `<span class="etiqueta ${tom}">${nome}</span>`;
const linha = (titulo, texto, fim = '') => `<li class="regra-l"><div><b>${titulo}</b><small>${texto}</small></div>${fim}</li>`;
const dia = (t) => ddmm(diaLocal(t));
const recibo = (p) => (p.comprovante_path ? `<button data-a="comprovante" data-p="${esc(p.item_id)}">Comprovante</button>` : '');

const corpo = {
  pagamentos() {
    const p = d.pendentes;
    return `${p.length ? `<ul class="lista">${p.map((x) => linha(`${esc(x.cliente_nome)}, ${V.reais(x.valor)}`, `${esc(x.plano_codigo || 'ramos')}. ${x.status === 'informado' ? `Informou em ${dia(x.informado_em)}` : `Aberta em ${dia(x.criado_em)}, sem aviso de pagamento`}. ${x.txid ? `Código ${esc(x.txid)}` : 'Sem código'}`,
      `${etiqueta(V.situacao(x))}${recibo(x)}<button class="principal" data-a="confirmar" data-p="${esc(x.item_id)}">Confirmar</button><button data-a="recusar" data-p="${esc(x.item_id)}">Recusar</button>`)).join('')}</ul>` : '<p class="sem-cliente">Nenhum pagamento para conferir.</p>'}
      <h2>Recebidos em 90 dias</h2>${d.recebidos.length ? `<ul class="lista">${d.recebidos.map((x) => linha(`${esc(x.cliente_nome)}, ${V.reais(x.valor)}`, `${dia(x.data_pgto || x.confirmado_em)}, ${x.origem === 'extrato' ? 'pelo extrato' : 'confirmado aqui'}. ${x.txid ? `Código ${esc(x.txid)}` : 'Sem código'}`, recibo(x))).join('')}</ul>` : '<p>Nenhum.</p>'}
      <p class="apoio">Pix que bate com o extrato da Raiz é confirmado sozinho.</p>`;
  },
  site() {
    const t = V.totais(d.site);
    const maior = Math.max(1, ...d.site.map((p) => p.visitas));
    const robo = V.etapasRobo(d.robo);
    return `<p class="abre">${plural(t.visitas, 'visita', 'visitas')} em 30 dias, ${V.comparar(t.visitas, t.antes)}.</p>
      <ul class="barras">${[['Visitaram', t.visitas], ['Tocaram num botão', t.cliques], ['Começaram o teste', t.comecaram], ['Concluíram o cadastro', t.concluiram]].map(([n, v]) => `<li><span>${n}</span><b>${v}</b>${barra(Math.min(v, t.visitas), t.visitas)}</li>`).join('')}</ul>
      ${t.erros ? `<p class="onde"><b>${plural(t.erros, 'erro', 'erros')} no cadastro do teste.</b> Alguém tentou e não conseguiu.</p>` : ''}
      <h2>Por página</h2><ul class="barras">${d.site.map((p) => `<li><span>${esc(V.nomePagina(p.pagina))}<small> ${plural(p.comecaram, 'teste começado', 'testes começados')}, ${plural(p.concluiram, 'concluído', 'concluídos')}${p.erros ? `, ${plural(p.erros, 'erro', 'erros')}` : ''}</small></span><b>${p.visitas}</b>${barra(p.visitas, maior)}</li>`).join('')}</ul>
      <h2>De onde vieram</h2><ul class="simples">${d.chegaram.map((c) => `<li>${esc(c.de === 'direto' ? 'Direto, sem origem' : c.de)}: <b>${c.visitas}</b></li>`).join('') || '<li>Ninguém ainda.</li>'}</ul>
      <h2>Pelo robô</h2><ul class="simples">${robo.map((e) => `<li>${esc(e.nome)}: <b>${e.numeros}</b></li>`).join('') || '<li>Ninguém ainda.</li>'}</ul>`;
  },
  ofertas: () => V.porPagina(d.ofertas).map(([o, l]) => `<h2>${esc(V.nomePagina(o))}</h2><ul class="lista">${l.map((x) => `<li class="pessoa"><button class="nome" data-a="oferta" data-p="${esc(x.id)}">${esc(x.titulo)}<small>${V.preco(x)}. Teste de ${x.dias} dias${x.selo ? `. Selo ${esc(x.selo)}` : ''}</small></button>${etiqueta(x.publicada ? ['ok', 'No site'] : ['neutro', 'Fora do site'])}</li>`).join('')}</ul>`).join('')
    + '<p class="apoio">Preço, prazo e oferta nova passam pelo Claude, porque o mesmo preço vale em mais de uma página.</p>',
};

function pintar(alvo) {
  const n = V.aDecidir(d.pendentes).length;
  alvo.innerHTML = `<h1>${n ? `${plural(n, 'pagamento', 'pagamentos')} para conferir` : 'Vendas'}</h1><div class="fichas" role="group" aria-label="Parte">${Object.entries(V.PARTES).map(([k, t]) => `<button data-a="parte" data-p="${k}" aria-pressed="${k === parte}">${t}</button>`).join('')}</div><div id="corpo-vendas">${corpo[parte]()}</div>`;
}

async function buscar() {
  const hoje = diaLocal(new Date());
  const [painel, pendentes, recebidos, robo] = await Promise.all([ler('fn_vendas_painel'), ler('fn_gestao_pagamentos_pendentes_v2'), ler('fn_gestao_pagamentos_recebidos', { p_dias: 90 }), ler('fn_comercial_funil_whatsapp', { p_data_inicio: somaDias(hoje, -29), p_data_fim: hoje })]);
  d = { ...painel, pendentes, recebidos, robo };
}

export async function telaVendas(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Vendas</h1>${espera('Lendo')}`;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Vendas</h1>${falha('as vendas', e)}`; }
}

// A janela só fecha quando o banco aceita; se recusar, o que foi digitado continua lá.
function janela(html, alvo, montar) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  j.innerHTML = html;
  const nota = (t) => { $('#nota-venda', j).textContent = t; };
  $('#x-venda', j).onclick = () => j.close();
  $('form', j).onsubmit = async (ev) => {
    ev.preventDefault();
    if (gravando) return;
    const pedido = montar(j);
    if (pedido.erro) { nota(pedido.erro); return; }
    gravando = true;
    nota('Gravando.');
    try { await gravar(pedido.funcao, pedido.parametros); } catch (e) { gravando = false; nota(`Nada mudou. ${e.message}`); return; }
    gravando = false;
    j.close();
    let fim = pedido.nota;
    try { await buscar(); if (location.hash === '#vendas') pintar(alvo); } catch { fim += ' Atualize a página para ver.'; }
    avisar(fim);
  };
  j.showModal();
  return j;
}
const pe = (nome, classe = 'principal') => `<p id="nota-venda" role="status"></p><div class="pe"><button class="${classe}">${nome}</button><button type="button" id="x-venda">Cancelar</button></div>`;

function confirmar(p, alvo) {
  janela(`<h2 id="j-t">Confirmar pagamento</h2><p><b>${esc(p.cliente_nome)}</b>, ${p.txid ? `código ${esc(p.txid)}` : 'sem código'}</p><p class="apoio">${p.liberado_em ? 'O plano já está liberado.' : 'Libera o plano na hora.'} O cliente é avisado no app.</p>
    <form><label class="campo" for="p-valor">Valor recebido (R$)</label><input id="p-valor" inputmode="decimal" required value="${Number(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, useGrouping: false })}">
    <label class="campo" for="p-dia">Recebido em</label><input id="p-dia" type="date" required max="${diaLocal(new Date())}" value="${diaLocal(new Date())}">${pe('Confirmar')}</form>`, alvo, (j) => {
    const v = V.lerReais($('#p-valor', j).value);
    return v === undefined ? { erro: 'Informe o valor, como 149,00.' } : { funcao: 'fn_gestao_pagamento_confirmar', parametros: { p_item_id: p.item_id, p_valor_recebido: v, p_data: $('#p-dia', j).value }, nota: 'Pagamento confirmado.' };
  });
}
function recusar(p, alvo) {
  janela(`<h2 id="j-t">Recusar pagamento</h2><p><b>${esc(p.cliente_nome)}</b>, ${V.reais(p.valor)}</p><p class="apoio">${p.liberado_em ? 'O plano liberado volta para a situação anterior.' : 'A cobrança é encerrada.'}</p>
    <form><label class="campo" for="p-motivo">Motivo, que o cliente vê</label><textarea id="p-motivo" rows="3" maxlength="300" minlength="5" required></textarea>${pe('Recusar', 'perigo')}</form>`, alvo,
  (j) => ({ funcao: 'fn_gestao_pagamento_recusar', parametros: { p_item_id: p.item_id, p_motivo: $('#p-motivo', j).value.trim() }, nota: 'Pagamento recusado.' }));
}
function oferta(o, alvo) {
  const campo = (id, nome, v, max, extra = '') => `<label class="campo" for="o-${id}">${nome}</label><input id="o-${id}" maxlength="${max}" value="${esc(v ?? '')}" ${extra}>`;
  const novo = (j) => ({ ...Object.fromEntries(['titulo', 'subtitulo', 'botao', 'selo'].map((c) => [c, $(`#o-${c}`, j).value])), publicada: $('#o-pub', j).checked });
  const w = janela(`<h2 id="j-t">${esc(o.titulo)}</h2><p>${esc(V.nomePagina(o.origem))}. ${V.preco(o)}. Teste de ${o.dias} dias.</p>
    <form><label class="opcao"><input type="checkbox" id="o-pub"${o.publicada ? ' checked' : ''}>No site</label>
    ${campo('titulo', 'Título', o.titulo, 60, 'required')}${campo('subtitulo', 'Frase', o.subtitulo, 200)}${campo('botao', 'Botão', o.botao, 60, 'required')}${campo('selo', 'Selo (opcional)', o.selo, 30)}
    ${campo('motivo', 'Motivo', '', 200, 'required placeholder="Fica no registro"')}<ul class="simples" id="o-muda"></ul>${pe('Gravar')}</form>`, alvo, (j) => {
    const m = V.mudancas(o, novo(j));
    return Object.keys(m).length ? { funcao: 'fn_oferta_definir', parametros: { p_campanha_id: o.id, p_valores: m, p_motivo: $('#o-motivo', j).value.trim() }, nota: 'Oferta mudada no site.' } : { erro: 'Nada mudou.' };
  });
  $('form', w).oninput = () => { $('#o-muda', w).innerHTML = V.descrever(o, V.mudancas(o, novo(w))).map((t) => `<li>${esc(t)}</li>`).join(''); };
}

export async function acaoVendas(alvo, el) {
  if (!d || gravando) return;
  const { a, p } = el.dataset;
  const item = [...d.pendentes, ...d.recebidos].find((x) => x.item_id === p);
  if (a === 'parte') { parte = p; pintar(alvo); }
  else if (a === 'confirmar') confirmar(item, alvo);
  else if (a === 'recusar') recusar(item, alvo);
  else if (a === 'oferta') oferta(d.ofertas.find((x) => x.id === p), alvo);
  else if (a === 'comprovante') {
    el.disabled = true;
    try { await abrirComprovante(item.comprovante_path); } catch (e) { avisar(`Não abriu. ${e.message}`); }
    el.disabled = false;
  }
}
