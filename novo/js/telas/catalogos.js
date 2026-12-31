// VERSÃO: v1.0.0 (30/12/2026)
import { gravar, ler } from '../banco.js';
import * as K from '../catalogos.js';
import { chaveDe } from '../pessoas.js';
import { diaLocal } from '../sessoes.js';
import { $, avisar, ddmm, esc, espera, falha, plural } from '../ui.js';

let c = null;
let parte = 'tipos';
let vista = 'lista';
let ramo = { tipos: '', usos: 'imoveis' };
let colunas = { tipos: null, usos: null }; // nulo: as colunas de sempre
let especie = '';
let busca = '';
let gravando = false;
const mud = new Map(); // "linha|coluna" → estado novo; vale para a tabela aberta

const lista = (m) => [...m.values()];
const nomeRamo = (r) => c.ramos.get(r)?.nome || r;
const opRamos = () => lista(c.ramos).map((r) => [r.codigo, r.nome]);
const opcoes = (l, atual, vazio) => `${vazio == null ? '' : `<option value="">${vazio}</option>`}${l.map(([k, n]) => `<option value="${esc(k)}"${k === atual ? ' selected' : ''}>${esc(n)}</option>`).join('')}`;
const combina = (x) => !busca || chaveDe(`${x.nome} ${x.codigo} ${(x.sinonimos || []).join(' ')}`).includes(chaveDe(busca));
const etiqueta = (tom, nome) => `<span class="etiqueta ${tom}">${nome}</span>`;
const situacao = (s) => (s === 'ativo' || s === true ? '' : etiqueta('neutro', s === false ? 'Desligado' : K.nomeSituacao(s)));
const linha = (a, x, texto, fim = '') => `<li class="pessoa"><button class="nome" data-a="${a}" data-p="${esc(x.codigo)}">${esc(x.nome)}<small>${esc(texto)}</small></button>${fim}</li>`;
const emTabela = () => vista === 'tabela' && (parte === 'tipos' || parte === 'usos');

const listas = {
  ramos: () => lista(c.ramos).filter(combina).map((r) => linha('ramo', r, `${plural(K.tiposDoRamo(c, r.codigo).length, 'tipo', 'tipos')}, ${plural(K.usosDoRamo(c, r.codigo).length, 'uso', 'usos')}. ${K.alcance(r)}`, situacao(r.status))),
  tipos: () => K.tiposDoRamo(c, ramo.tipos).filter(combina).map((t) => linha('tipo', t, `${nomeRamo(t.ramo)}${t.ramos_extra.length ? `, também em ${t.ramos_extra.map(nomeRamo).join(' e ')}` : ''}. ${plural(K.usosDoTipo(c, t.codigo).filter((u) => !u.universal).length, 'uso próprio', 'usos próprios')}, ${K.alcance(t)}`, situacao(t.ativo))),
  usos: () => K.usosDoRamo(c, ramo.usos).filter(combina).map((u) => linha('uso', u, `${u.universal ? 'Todos os tipos' : plural(Object.keys(u.tipos).length, 'tipo', 'tipos')}, ${K.ACORDOS[u.acordo] || u.acordo}. ${K.alcance(u)}`, situacao(u.status))),
  documentos: () => lista(c.documentos).filter((d) => combina(d) && (busca || !especie || (especie === '-' ? !d.categoria_codigo : d.categoria_codigo === especie))).map((d) => linha('documento', d, `${c.especies.find((e) => e.codigo === d.categoria_codigo)?.nome || 'Sem espécie'}. ${plural(d.itens, 'controle', 'controles')}`, `${d.ia_reconhece ? etiqueta('ok', 'IA reconhece') : ''}${situacao(d.ativo)}`)),
  alteracoes: () => c.alteracoes.map((a) => K.alteracao(c, a)).filter((a) => !busca || chaveDe(a.nome).includes(chaveDe(busca))).map((a) => `<li class="regra-l"><div><b>${esc(a.nome)}</b><small>${K.PARTES[a.parte]}, ${ddmm(diaLocal(a.em))}, ${esc(a.quem)}</small>${a.linhas.map((t) => `<p class="muda">${esc(t)}</p>`).join('')}</div></li>`),
};

// Tabela: as linhas são os itens do ramo escolhido; as colunas, você escolhe.
const linhasTab = () => (parte === 'tipos' ? K.tiposDoRamo(c, ramo.tipos) : K.usosDoRamo(c, ramo.usos)).filter(combina);
const colunasPadrao = () => (parte === 'tipos' ? opRamos().map(([k]) => k) : K.tiposDoRamo(c, ramo.usos).map((t) => t.codigo));
const todasColunas = () => (parte === 'tipos' ? lista(c.ramos) : lista(c.tipos));
const colunasTab = () => { const q = colunas[parte] ?? colunasPadrao(); return todasColunas().filter((x) => q.includes(x.codigo)); };

function celula(l, col) {
  const k = `${l.codigo}|${col.codigo}`;
  const td = `<td${mud.has(k) ? ' class="mudou"' : ''}>`;
  const bt = (on, texto, curto) => `${td}<button class="lig ${on ? 'on' : 'off'}" data-a="celula" data-l="${esc(l.codigo)}" data-c="${esc(col.codigo)}" aria-label="${esc(l.nome)}, ${esc(col.nome)}: ${texto}">${curto}</button></td>`;
  if (parte === 'tipos') {
    if (l.ramo === col.codigo) return '<td><b>Principal</b></td>';
    const on = mud.get(k) ?? l.ramos_extra.includes(col.codigo);
    return bt(on, on ? 'também serve' : 'não serve', on ? 'Serve' : '–');
  }
  if (l.universal) return '<td>Todos</td>';
  const e = mud.get(k) ?? K.estadoUso(l, col.codigo);
  return bt(e.uso || e.repouso, K.nomeEstado(e), e.uso || e.repouso ? K.nomeEstado(e) : '–');
}
function tabela() {
  const ls = linhasTab();
  const cs = colunasTab();
  if (!ls.length || !cs.length) return `<p>${cs.length ? 'Nada neste ramo.' : 'Escolha pelo menos uma coluna.'}</p>`;
  return `<div class="quadro textos" tabindex="0" role="region" aria-label="${parte === 'tipos' ? 'Tipos e ramos' : 'Usos e tipos'}"><table><thead><tr><th scope="col">${parte === 'tipos' ? 'Tipo' : 'Uso'}</th>${cs.map((x) => `<th scope="col">${esc(x.nome)}</th>`).join('')}</tr></thead>
    <tbody>${ls.map((l) => `<tr><th scope="row"><button class="nome" data-a="${parte === 'tipos' ? 'tipo' : 'uso'}" data-p="${esc(l.codigo)}">${esc(l.nome)}</button></th>${cs.map((x) => celula(l, x)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const barraMud = () => (mud.size ? `<div class="lote" role="region" aria-label="Mudanças"><b>${plural(mud.size, 'mudança', 'mudanças')} sem gravar</b><div><button data-a="revisar">Revisar</button><button data-a="descartar">Descartar</button></div></div>` : '');

function miolo() {
  if (emTabela()) return `${tabela()}${barraMud()}`;
  const l = listas[parte]();
  return l.length ? `<ul class="lista">${l.join('')}</ul>` : '<p>Nada encontrado.</p>';
}
function repintar(alvo) {
  const q = $('.quadro', alvo);
  const lugar = q ? [q.scrollLeft, q.scrollTop] : [0, 0];
  $('#miolo', alvo).innerHTML = miolo();
  const n = $('.quadro', alvo);
  if (n) [n.scrollLeft, n.scrollTop] = lugar;
}
function filtros() {
  const tab = parte === 'tipos' || parte === 'usos';
  const sel = tab ? `<select data-f="ramo" aria-label="Ramo">${opcoes(opRamos(), ramo[parte], 'Todos os ramos')}</select>`
    : parte === 'documentos' ? `<select data-f="especie" aria-label="Espécie">${opcoes([['-', 'Sem espécie'], ...c.especies.filter((e) => lista(c.documentos).some((d) => d.categoria_codigo === e.codigo)).map((e) => [e.codigo, e.nome])], especie, 'Todas as espécies')}</select>` : '';
  return `<div class="barra-f"><input type="search" id="busca-cat" placeholder="Buscar" aria-label="Buscar" value="${esc(busca)}">${sel}
    ${tab ? `<button data-a="vista" aria-pressed="${vista === 'tabela'}">Em tabela</button>${vista === 'tabela' ? '<button data-a="colunas">Colunas</button>' : ''}` : ''}
    ${parte === 'tipos' && vista === 'lista' ? '<button data-a="tipo">Tipo novo</button>' : ''}${parte === 'documentos' ? '<button data-a="documento">Documento novo</button>' : ''}</div>`;
}
function pintar(alvo) {
  alvo.innerHTML = `<h1>Catálogos</h1><div class="fichas" role="group" aria-label="Parte">${Object.entries(K.PARTES).map(([k, n]) => `<button data-a="parte" data-p="${k}" aria-pressed="${k === parte}">${n}</button>`).join('')}</div>${filtros()}<div id="miolo">${miolo()}</div>
    <p class="apoio">${parte === 'alteracoes' ? 'As últimas 200. Antes de 30/12/2026, documentos não guardavam o antes e o depois.' : 'Vale para todas as empresas na próxima vez que o app abrir. Nada se apaga: desliga.'}</p>`;
  $('#busca-cat', alvo).addEventListener('input', (ev) => { busca = ev.target.value; repintar(alvo); });
}
const buscar = async () => { c = K.montar(await ler('fn_catalogos_painel')); };
export async function telaCatalogos(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Catálogos</h1>${espera('Lendo')}`;
  mud.clear();
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Catálogos</h1>${falha('os catálogos', e)}`; }
}

function campo(f, v) {
  const id = `k-${f.k}`;
  if (f.t === 'bool') return `<label class="opcao"><input type="checkbox" id="${id}"${v ? ' checked' : ''}>${f.rot}</label>`;
  if (f.t === 'multi') return `<fieldset id="${id}"><legend class="campo">${f.rot}</legend>${f.op.map(([k, n]) => `<label class="op"><input type="checkbox" value="${esc(k)}"${(v || []).includes(k) ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</fieldset>`;
  const rot = `<label class="campo" for="${id}">${f.rot}</label>`;
  if (f.t === 'sel') return `${rot}<select id="${id}">${opcoes(f.op, v, f.vazio)}</select>`;
  if (f.t === 'area' || f.t === 'lista') return `${rot}<textarea id="${id}" rows="${f.t === 'lista' ? 2 : 3}">${esc(f.t === 'lista' ? (v || []).join(', ') : v ?? '')}</textarea>`;
  return `${rot}<input id="${id}" value="${esc(v ?? '')}"${f.t === 'num' ? ' inputmode="numeric"' : ' maxlength="120"'}${f.obr ? ' required' : ''}>`;
}
function valor(f, j) {
  const e = $(`#k-${f.k}`, j);
  if (f.t === 'bool') return e.checked;
  if (f.t === 'multi') return [...e.querySelectorAll('input:checked')].map((i) => i.value);
  if (f.t === 'num') return K.lerInteiro(e.value);
  if (f.t === 'lista') return K.lerLista(e.value);
  return e.value.trim();
}

// Uma janela para os quatro catálogos. O que muda aparece antes de gravar; se o banco recusar, o que foi digitado fica.
function editar({ titulo, fixos = [], aviso = '', campos, antes, novo = false, conferir = () => '', enviar }, alvo) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  j.innerHTML = `<h2 id="j-t">${esc(titulo)}</h2>${fixos.length ? `<ul class="simples">${fixos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<form>${campos.map((f) => campo(f, antes[f.k])).join('')}
    <div id="k-muda"></div><p id="k-nota" role="status"></p><div class="pe"><button class="principal">${novo ? 'Criar' : 'Gravar'}</button><button type="button" id="k-x">Cancelar</button></div></form>`;
  const nota = (t) => { $('#k-nota', j).textContent = t; };
  const lido = () => Object.fromEntries(campos.map((f) => [f.k, valor(f, j)]));
  $('#k-x', j).onclick = () => j.close();
  const form = $('form', j);
  form.oninput = () => {
    const l = novo ? [] : K.descrever(campos, antes, K.mudancas(campos, antes, lido()));
    $('#k-muda', j).innerHTML = l.length ? `<h3 class="tambem">O que muda</h3><ul class="simples">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${aviso ? `<p class="apoio">${esc(aviso)}</p>` : ''}` : '';
    nota('');
  };
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (gravando) return;
    const v = lido();
    const ruim = campos.find((f) => v[f.k] === undefined);
    const vazio = campos.find((f) => f.obr && !v[f.k]);
    const m = K.mudancas(campos, antes, v);
    const erro = ruim ? `${ruim.rot}: use um número inteiro.` : vazio ? `Preencha: ${vazio.rot}.` : !Object.keys(m).length ? 'Nada mudou.' : conferir(v, m);
    if (erro) { nota(erro); return; }
    gravando = true;
    nota('Gravando.');
    let deu = '';
    try { await enviar(m, v); } catch (e) { deu = e.message; }
    gravando = false;
    try { await buscar(); if (location.hash === '#catalogos') pintar(alvo); } catch { /* a próxima leitura atualiza */ }
    if (deu) { nota(`Não gravou. ${deu}`); return; }
    j.close();
    avisar(novo ? 'Criado.' : 'Gravado.');
  };
  j.showModal();
}

const NOME = { k: 'nome', rot: 'Nome', t: 'texto', obr: true };
function abrirRamo(r, alvo) {
  editar({ titulo: r.nome, fixos: [`Código: ${r.codigo}`, `Soma valor: ${r.soma_valor ? 'sim' : 'não'}${r.bens ? '. Travado, porque há bens no ramo' : ''}`, `Alcance: ${K.alcance(r)}`], aviso: `Alcance: ${K.alcance(r)}.`, antes: r,
    campos: [NOME, { k: 'descricao', rot: 'Descrição', t: 'area' }, { k: 'unidade_singular', rot: 'Um bem se chama', t: 'texto', obr: true }, { k: 'unidade_plural', rot: 'Vários bens se chamam', t: 'texto', obr: true },
      { k: 'nome_subativo_singular', rot: 'Uma parte se chama', t: 'texto' }, { k: 'nome_subativo_plural', rot: 'Várias partes se chamam', t: 'texto' }, ...(r.bens ? [] : [{ k: 'soma_valor', rot: 'Soma valor', t: 'bool' }]),
      { k: 'ordem', rot: 'Ordem', t: 'num' }, { k: 'status', rot: 'Situação', t: 'sel', op: K.SITUACOES }],
    conferir: (v) => (v.ordem == null ? 'Preencha: Ordem.' : ''), enviar: (m) => gravar('fn_catalogo_ramo_salvar', { p: { codigo: r.codigo, ...m } }) }, alvo);
}
function abrirTipo(t, alvo) {
  const antes = t ?? { ramo: ramo.tipos || 'imoveis', ramos_extra: [], ativo: true };
  const repouso = lista(c.usos).filter((u) => u.status === 'ativo' && (u.universal || (t && u.tipos[t.codigo]?.repouso))).map((u) => [u.codigo, u.nome]);
  if (t?.modelo_repouso_padrao && !repouso.some(([k]) => k === t.modelo_repouso_padrao)) repouso.push([t.modelo_repouso_padrao, c.usos.get(t.modelo_repouso_padrao)?.nome || t.modelo_repouso_padrao]);
  editar({ titulo: t?.nome || 'Tipo novo', novo: !t, antes: t ? antes : {}, aviso: t ? `Alcance: ${K.alcance(t)}.` : '',
    fixos: t ? [`Código: ${t.codigo}`, `Usos: ${K.usosDoTipo(c, t.codigo).map((u) => u.nome).join(', ')}`, `Alcance: ${K.alcance(t)}`] : [],
    campos: [NOME, ...(t ? [] : [{ k: 'categoria', rot: 'Natureza', t: 'sel', op: K.CATEGORIAS, vazio: 'Escolha', obr: true }]), { k: 'ramo', rot: 'Ramo principal', t: 'sel', op: opRamos(), ...(t ? {} : { vazio: 'Escolha', obr: true }) },
      { k: 'ramos_extra', rot: 'Também serve em', t: 'multi', op: opRamos() }, { k: 'segmento', rot: 'Grupo', t: 'texto' }, { k: 'modelo_repouso_padrao', rot: 'Repouso padrão', t: 'sel', op: repouso, vazio: 'Nenhum' },
      { k: 'aceita_subativos', rot: 'Tem partes dentro', t: 'bool' }, { k: 'pode_ser_subativo', rot: 'Pode ser parte de outro', t: 'bool' }, { k: 'exemplo_nome', rot: 'Exemplo de nome', t: 'texto' }, ...(t ? [{ k: 'ativo', rot: 'Ativo', t: 'bool' }] : [])],
    conferir: (v, m) => {
      if (v.ramos_extra.includes(v.ramo)) return 'O ramo principal não entra em "Também serve em".';
      if (!t) return c.tipos.has(K.codigoDe(v.nome)) ? 'Já existe um tipo com esse nome.' : K.codigoDe(v.nome) ? '' : 'Use letras no nome.';
      return m.ramos_extra ? t.ramos_extra.filter((x) => !m.ramos_extra.includes(x) && x !== v.ramo).map((x) => K.travaRamo(t, x)).find(Boolean) || '' : '';
    },
    enviar: (m, v) => gravar('fn_cofre_tipo_ativo_upsert', { r: { codigo: t?.codigo || K.codigoDe(v.nome), ...m } }) }, alvo);
}
function abrirUso(u, alvo) {
  const onde = Object.keys(u.tipos).map((t) => c.tipos.get(t)?.nome).filter(Boolean).join(', ');
  editar({ titulo: u.nome, antes: u, aviso: `Alcance: ${K.alcance(u)}.`, fixos: [`Código: ${u.codigo}`, `Ramo: ${nomeRamo(u.ramo)}. Acordo: ${K.ACORDOS[u.acordo] || u.acordo}. Travados: o app e o robô dependem deles`, `Vale em: ${u.universal ? 'todos os tipos' : onde || 'nenhum tipo'}`,
    ...(u.universal ? [] : ['Para mudar os tipos, use Em tabela'])],
    campos: [NOME, { k: 'descricao', rot: 'Descrição', t: 'area' }, { k: 'status', rot: 'Situação', t: 'sel', op: K.SITUACOES }, { k: 'ordem', rot: 'Ordem', t: 'num' }],
    conferir: (v) => (v.ordem == null ? 'Preencha: Ordem.' : ''), enviar: (m) => gravar('fn_catalogo_uso_salvar', { p: { codigo: u.codigo, ...m } }) }, alvo);
}
function abrirDocumento(d, alvo) {
  const antes = d ? { ...d, onde: d.onde.filter((o) => o.ativo).map((o) => o.valor) } : {};
  const especies = c.especies.filter((e) => e.ativo || e.codigo === d?.categoria_codigo).map((e) => [e.codigo, e.nome]);
  editar({ titulo: d?.nome || 'Documento novo', novo: !d, antes, aviso: 'Vale também para a leitura da IA. A versão anterior fica guardada.', fixos: d ? [`Código: ${d.codigo}`, `Tipo: ${c.controles.find((x) => x.codigo === d.tipo)?.nome || d.tipo}`, `A IA reconhece: ${d.ia_reconhece ? 'sim' : 'não'}`, plural(d.itens, 'controle usa', 'controles usam')] : [],
    campos: [NOME, ...(d ? [] : [{ k: 'tipo', rot: 'Tipo', t: 'sel', op: c.controles.map((x) => [x.codigo, x.nome]), vazio: 'Escolha', obr: true }]), { k: 'categoria_codigo', rot: 'Espécie', t: 'sel', op: especies, ...(d?.categoria_codigo ? {} : { vazio: 'Sem espécie' }) },
      { k: 'titular_escopo', rot: 'De quem é', t: 'multi', op: K.TITULARES }, { k: 'onde', rot: 'Em quais bens vale', t: 'multi', op: K.CATEGORIAS }, { k: 'sinonimos', rot: 'Sinônimos, separados por vírgula', t: 'lista' }, { k: 'como_reconhecer', rot: 'Como reconhecer', t: 'area' },
      { k: 'antecedencia_padrao_dias', rot: 'Dias de aviso', t: 'num' }, ...(d ? [{ k: 'ativo', rot: 'Ativo', t: 'bool' }] : [{ k: 'ia_reconhece', rot: 'A IA pode reconhecer', t: 'bool' }])],
    conferir: (v) => (d?.gera_controle_padrao && v.antecedencia_padrao_dias == null ? 'Este documento cria controle sozinho. Informe os dias de aviso.'
      : !d && c.documentos.has(K.codigoDe(v.nome)) ? 'Já existe um documento com esse nome.' : !d && !K.codigoDe(v.nome) ? 'Use letras no nome.' : ''),
    enviar: async ({ onde, ...m }, v) => {
      let id = d?.id;
      if (!d || Object.keys(m).length) id = await gravar('fn_cofre_catalogo_upsert', { r: { codigo: d?.codigo || K.codigoDe(v.nome), ...m, ...(d ? {} : { ia_reconhece: v.ia_reconhece }) } });
      if (onde) for (const r of K.pedidosOnde(d, id, onde)) await gravar('fn_cofre_aplicabilidade_upsert', { r });
    } }, alvo);
}

function escolherColunas(alvo) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  const hoje = colunasTab().map((x) => x.codigo);
  const nome = parte === 'tipos' ? 'ramos' : 'tipos';
  j.innerHTML = `<h2 id="j-t">Quais ${nome} mostrar</h2><form><button type="button" class="texto" id="k-todos">Marcar ou desmarcar tudo</button>${todasColunas().map((x) => `<label class="op"><input type="checkbox" value="${esc(x.codigo)}"${hoje.includes(x.codigo) ? ' checked' : ''}><span>${esc(x.nome)}${parte === 'usos' ? `<small>${esc(nomeRamo(x.ramo))}</small>` : ''}</span></label>`).join('')}
    <div class="pe"><button class="principal">Mostrar</button><button type="button" id="k-x">Cancelar</button></div></form>`;
  const caixas = [...j.querySelectorAll('input')];
  $('#k-x', j).onclick = () => j.close();
  $('#k-todos', j).onclick = () => { const t = caixas.every((x) => x.checked); for (const x of caixas) x.checked = !t; };
  $('form', j).onsubmit = (ev) => { ev.preventDefault(); colunas[parte] = caixas.filter((x) => x.checked).map((x) => x.value); j.close(); pintar(alvo); };
  j.showModal();
}

// Mudanças da tabela, juntas por linha: cada tipo ou uso é uma gravação só.
function porLinha() {
  const g = new Map();
  for (const [k, v] of mud) { const [l, col] = k.split('|'); if (!g.has(l)) g.set(l, []); g.get(l).push([col, v]); }
  return [...g].map(([l, m]) => {
    if (parte === 'tipos') {
      const t = c.tipos.get(l);
      const extra = new Set(t.ramos_extra);
      for (const [r, on] of m) extra[on ? 'add' : 'delete'](r);
      return { x: t, textos: m.map(([r, on]) => (on ? `Passa a servir em ${nomeRamo(r)}` : `Deixa de servir em ${nomeRamo(r)}`)), pedido: ['fn_cofre_tipo_ativo_upsert', { r: { codigo: l, ramos_extra: [...extra] } }] };
    }
    const u = c.usos.get(l);
    return { x: u, textos: m.map(([t, e]) => `${c.tipos.get(t).nome}: ${K.nomeEstado(K.estadoUso(u, t))} → ${K.nomeEstado(e)}`), pedido: ['fn_catalogo_uso_salvar', { p: { codigo: l, tipos: m.map(([tipo, e]) => ({ tipo, ...e })) } }] };
  });
}
function revisar(alvo) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  const l = porLinha();
  j.innerHTML = `<h2 id="j-t">Revisar ${plural(mud.size, 'mudança', 'mudanças')}</h2>${l.map((g) => `<h3 class="tambem">${esc(g.x.nome)}</h3><p class="apoio">Alcance: ${K.alcance(g.x)}.</p><ul class="simples">${g.textos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`).join('')}
    <p id="k-nota" role="status"></p><div class="pe"><button class="principal" id="k-ok">Gravar</button><button id="k-x">Cancelar</button></div>`;
  $('#k-x', j).onclick = () => j.close();
  $('#k-ok', j).onclick = async () => {
    if (gravando) return;
    gravando = true;
    $('#k-nota', j).textContent = 'Gravando.';
    const erros = [];
    for (const g of l) {
      try { await gravar(...g.pedido); for (const k of [...mud.keys()]) if (k.startsWith(`${g.x.codigo}|`)) mud.delete(k); } catch (e) { erros.push(`${g.x.nome}: ${e.message}`); }
    }
    gravando = false;
    try { await buscar(); } catch { erros.push('Não consegui reler. Atualize a página.'); }
    if (location.hash === '#catalogos') pintar(alvo);
    if (erros.length) { $('#k-nota', j).textContent = `${l.length - erros.length} de ${l.length} gravados. ${erros.join(' ')}`; $('#k-ok', j).hidden = true; $('#k-x', j).textContent = 'Fechar'; return; }
    j.close();
    avisar('Gravado.');
  };
  j.showModal();
}
function mexer(alvo, l, col) {
  const k = `${l}|${col}`;
  if (parte === 'tipos') {
    const t = c.tipos.get(l);
    const era = t.ramos_extra.includes(col);
    const novo = !(mud.get(k) ?? era);
    const trava = novo ? '' : K.travaRamo(t, col);
    if (trava) { avisar(trava); return; }
    if (novo === era) mud.delete(k); else mud.set(k, novo);
  } else {
    const u = c.usos.get(l);
    const t = c.tipos.get(col);
    const era = K.estadoUso(u, col);
    let novo = K.proximo(mud.get(k) ?? era);
    // Pula os estados que o banco recusaria.
    let trava = '';
    for (let i = 0; i < 3 && K.travaUso(u, t, novo); i++) { trava = K.travaUso(u, t, novo); novo = K.proximo(novo); }
    if (trava) avisar(trava);
    if (K.mesmoEstado(novo, era)) mud.delete(k); else mud.set(k, novo);
  }
  repintar(alvo);
  alvo.querySelector(`[data-l="${CSS.escape(l)}"][data-c="${CSS.escape(col)}"]`)?.focus({ preventScroll: true });
}

export function acaoCatalogos(alvo, el) {
  if (!c || gravando) return;
  const { a, p, f, l, c: col } = el.dataset;
  const muda = f === 'ramo' || a === 'parte' || a === 'vista';
  if (muda && mud.size) { avisar('Há mudanças sem gravar. Revise ou descarte antes.'); if (f) el.value = ramo[parte]; return; }
  if (f === 'ramo') { ramo[parte] = el.value; colunas[parte] = null; pintar(alvo); }
  else if (f === 'especie') { especie = el.value; pintar(alvo); }
  else if (a === 'parte') { parte = p; busca = ''; pintar(alvo); }
  else if (a === 'vista') { vista = vista === 'tabela' ? 'lista' : 'tabela'; pintar(alvo); }
  else if (a === 'colunas') escolherColunas(alvo);
  else if (a === 'celula') mexer(alvo, l, col);
  else if (a === 'revisar') revisar(alvo);
  else if (a === 'descartar') { mud.clear(); repintar(alvo); }
  else if (mud.size) avisar('Há mudanças sem gravar. Revise ou descarte antes.');
  else if (a === 'ramo') abrirRamo(c.ramos.get(p), alvo);
  else if (a === 'tipo') abrirTipo(c.tipos.get(p), alvo);
  else if (a === 'uso') abrirUso(c.usos.get(p), alvo);
  else if (a === 'documento') abrirDocumento(c.documentos.get(p), alvo);
}
