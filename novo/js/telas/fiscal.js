// VERSÃO: v1.0.0 (29/12/2026)
// Regras fiscais: lista, versões e versão nova. Os botões da janela usam data-x, para não passarem pelo clique geral.
import { gravar, lerRegrasFiscais } from '../banco.js';
import * as F from '../fiscal.js';
import { diaLocal } from '../sessoes.js';
import { $, esc } from '../ui.js';

let lista = [];
const hoje = () => diaLocal(new Date());
export const buscarFiscal = async () => { lista = F.regras(await lerRegrasFiscais(), hoje()); };
export const resumoFiscal = () => F.resumo(lista);

const linha = (r) => `<li class="pessoa"><button class="nome" data-a="fiscal" data-p="${esc(r.chave)}">${esc(r.nome)}: ${esc(F.mostrar(r.atual))}<small>${F.base(r.atual.maturidade)}. ${r.atual.vigencia_fim ? `De ${F.data(r.atual.vigencia_inicio)} a ${F.data(r.atual.vigencia_fim)}` : `Desde ${F.data(r.atual.vigencia_inicio)}`}</small></button>
  <span class="etiqueta ${r.estado[0]}">${esc(r.estado[1])}</span></li>`;

export function corpoFiscal(busca) {
  const l = lista.filter((r) => F.contem(r, busca));
  if (!l.length) return '<p>Nenhuma regra com esse nome.</p>';
  const a = l.filter((r) => r.atencao);
  const bloco = ([g, x]) => `<h2>${g}</h2><ul class="lista">${x.map(linha).join('')}</ul>`;
  return (a.length ? bloco(['Pedem atenção', a]) : '') + F.porGrupo(l.filter((r) => !r.atencao)).map(bloco).join('');
}

const fonte = (l) => (l.fonte_nome ? (/^https:\/\//.test(l.fonte_url ?? '') ? `<a href="${esc(l.fonte_url)}" target="_blank" rel="noopener">${esc(l.fonte_nome)}</a>` : esc(l.fonte_nome)) : 'Sem fonte');

export function abrirFiscal(chave, janela, aoMudar) {
  let modo = null; // null | 'nova' | id da versão que está sendo revogada
  let ocupado = false;
  const r = () => lista.find((x) => x.chave === chave);
  const w = janela('');

  const versao = (l) => `<li><b>${esc(F.mostrar(l))}</b>, ${F.data(l.vigencia_inicio)} ${l.vigencia_fim ? `a ${F.data(l.vigencia_fim)}` : 'em diante'}
    <br><small>${{ vigente: F.vale(l, hoje()) ? 'Vale hoje' : l.vigencia_inicio > hoje() ? 'Ainda vai valer' : 'Já terminou', proposta: 'Proposta, não é usada', revogada: 'Revogada' }[l.status]}. ${F.base(l.maturidade)}. ${fonte(l)}${l.observacao ? `. ${esc(l.observacao)}` : ''}</small>
    ${F.mostrar(l) === 'Tabela' ? `<details><summary>Ver a tabela</summary><pre>${esc(F.editavel(l))}</pre></details>` : ''}
    ${l.status === 'revogada' ? '' : modo === l.id ? `<form class="pedido" data-f="revogar"><label class="campo" for="x-motivo">Motivo</label><input id="x-motivo" maxlength="200" required><p class="apoio">${F.anterior(r(), l) ? `Volta a valer ${esc(F.mostrar(F.anterior(r(), l)))}, sem data de fim.` : 'Não há versão anterior: a regra fica sem valor no período.'}</p>
      <div class="pe"><button class="perigo">Revogar</button><button type="button" data-x="volta">Cancelar</button></div></form>`
    : `<div class="fichas">${l.status === 'proposta' && !F.semValor(l) ? `<button data-x="vigorar" data-i="${l.id}">Passar a valer</button>` : ''}<button data-x="revogar" data-i="${l.id}">Revogar</button></div>`}</li>`;

  const formulario = (a) => {
    const longo = !F.numerico(a.tipo_valor) && a.tipo_valor !== 'data' && a.tipo_valor !== 'codigo';
    const min = F.inicioMinimo(r());
    const dia = hoje() > min ? hoje() : min;
    return `<form data-f="nova"><label class="campo" for="v-valor">Valor novo${{ percentual: ' (%)', moeda: ' (R$)' }[a.tipo_valor] || ''}</label>
      ${longo ? `<textarea id="v-valor" rows="8" required>${esc(F.editavel(a))}</textarea>` : `<input id="v-valor" ${a.tipo_valor === 'data' ? 'type="date"' : F.numerico(a.tipo_valor) ? 'inputmode="decimal"' : ''} required value="${esc(F.editavel(a))}">`}
      <label class="campo" for="v-inicio">Vale a partir de</label><input id="v-inicio" type="date" required min="${min}" value="${dia}">
      <label class="campo" for="v-base">Base legal</label><select id="v-base">${Object.entries(F.BASES).map(([k, n]) => `<option value="${k}"${k === a.maturidade ? ' selected' : ''}>${n}</option>`).join('')}<option value=""${a.maturidade ? '' : ' selected'}>Critério do Raiz, não é lei</option></select>
      <label class="campo" for="v-fonte">Fonte oficial</label><input id="v-fonte" maxlength="300" value="${esc(a.fonte_nome ?? '')}">
      <label class="campo" for="v-link">Link da fonte</label><input id="v-link" type="url" pattern="https://.*" title="Começa com https://" value="${esc(a.fonte_url ?? '')}">
      <label class="campo" for="v-obs">Observação</label><input id="v-obs" maxlength="300">
      <p id="v-efeito" class="onde"></p><div class="pe"><button class="principal">Criar versão</button><button type="button" data-x="volta">Cancelar</button></div></form>`;
  };

  function pintar(nota = '') {
    const x = r();
    w.innerHTML = `<h2 id="j-t">${esc(x.nome)}</h2><p>${esc(x.atual.descricao ?? '')}</p><p id="nota-fiscal" role="status">${esc(nota)}</p>
      ${modo === 'nova' ? formulario(x.atual) : `<ul class="simples">${x.versoes.map(versao).join('')}</ul><div class="pe"><button class="principal" data-x="nova">Nova versão</button><button data-x="fechar">Fechar</button></div>`}`;
    if (modo === 'nova') conferir();
    $('#x-motivo', w)?.focus();
  }

  function conferir() {
    const a = r().atual;
    const campo = $('#v-valor', w);
    const v = F.lerValor(a, campo.value);
    campo.setCustomValidity(v.erro || '');
    $('#v-fonte', w).setCustomValidity($('#v-base', w).value && !$('#v-fonte', w).value.trim() ? 'Informe a fonte oficial.' : '');
    const dia = $('#v-inicio', w).value;
    $('#v-efeito', w).textContent = v.erro ? v.erro : `Passa de ${F.mostrar(a)} para ${F.mostrar({ ...a, ...v })}${dia ? `, a partir de ${F.data(dia)}` : ''}. A versão atual fica guardada.`;
    return v;
  }

  async function fazer(funcao, parametros, nota) {
    if (ocupado) return;
    ocupado = true;
    try { await gravar(funcao, parametros); } catch (e) { ocupado = false; $('#nota-fiscal', w).textContent = `Nada mudou. ${e.message}`; $('#nota-fiscal', w).scrollIntoView({ block: 'center' }); return; }
    modo = null;
    try { await buscarFiscal(); } catch { nota += ' Atualize a página para ver.'; }
    ocupado = false;
    if (w.open && $('#nota-fiscal', w)) pintar(nota);
    aoMudar();
  }

  w.onclick = (ev) => {
    const b = ev.target.closest('button[data-x]');
    if (!b || ocupado) return;
    const { x, i } = b.dataset;
    if (x === 'fechar') w.close();
    else if (x === 'vigorar') fazer('fn_fiscal_parametro_status', { p_id: i, p_status: 'vigente', p_motivo: null }, 'Passou a valer.');
    else { modo = x === 'nova' ? 'nova' : x === 'revogar' ? i : null; pintar(); }
  };
  w.oninput = () => { if (modo === 'nova') conferir(); };
  w.onsubmit = (ev) => {
    const { f } = ev.target.dataset;
    if (!f) return;
    ev.preventDefault();
    if (f === 'revogar') { fazer('fn_fiscal_parametro_status', { p_id: modo, p_status: 'revogada', p_motivo: $('#x-motivo', w).value.trim() }, 'Versão revogada.'); return; }
    const a = r().atual;
    const v = conferir();
    if (v.erro) return;
    const t = (id) => $(id, w).value.trim() || null;
    fazer('fn_fiscal_parametro_versionar', { p_chave: chave, p_tipo_valor: a.tipo_valor, p_valor: v.valor, p_valor_texto: v.valor_texto, p_descricao: a.descricao, p_vigencia_inicio: t('#v-inicio'), p_status: 'vigente', p_maturidade: t('#v-base'),
      p_fonte_nome: t('#v-fonte'), p_fonte_url: t('#v-link'), p_fonte_consultada_em: hoje(), p_observacao: t('#v-obs') }, 'Versão criada.');
  };
  // A janela é a mesma para todas as telas: ao fechar, solta o que foi ligado aqui.
  w.addEventListener('close', () => { w.onclick = null; w.oninput = null; w.onsubmit = null; }, { once: true });
  pintar();
}
