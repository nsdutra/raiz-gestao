// VERSÃO: v1.1.0 (29/12/2026)
// Partes da ficha da empresa que têm leitura própria, avisos do robô por pessoa e a janela de convites. Os botões daqui usam data-x, para não
// passarem pelo clique geral do console.
import { enviarResumo, gravar, ler } from '../banco.js';
import { RESUMO, RITMOS, TIPOS_CONVITE, avisosPorTema, impedimento, limites, linkConvite, nomeAviso, nomeTipo, temas } from '../ficha.js';
import { diaLocal } from '../sessoes.js';
import { $, barra, ddmm, esc, espera, plural } from '../ui.js';

const secao = (nome, qtd, html, aberta) => `<details class="secao" data-s="${nome}"${aberta ? ' open' : ''}><summary><h2>${nome}</h2><b>${qtd}</b></summary><div>${html}</div></details>`;

const linhaRamo = (r, pedindo) => `<li class="regra-l"><div><b>${esc(r.nome)}</b><small>${plural(r.ativos, 'ativo', 'ativos')}${r.vencida ? '. Vencido' : ''}${r.editavel ? '' : '. Vem com o plano'}</small></div>
  <span class="etiqueta ${r.ligado ? 'ok' : 'neutro'}">${r.ligado ? 'Ligado' : 'Desligado'}</span>
  ${r.editavel ? `<button data-x="ramo" data-r="${esc(r.ramo)}">${r.ligado ? 'Desligar' : 'Ligar'}</button>` : ''}
  ${pedindo === r.ramo ? `<form class="pedido" data-r="${esc(r.ramo)}"><p>${r.ligado ? `${r.nome} some do app desta empresa. Nada é apagado.` : `${r.nome} aparece no app e acompanha a validade da empresa.`}</p>
    <label class="campo" for="f-motivo">Motivo${r.ligado ? '' : ' (opcional)'}</label><input id="f-motivo" maxlength="200"${r.ligado ? ' required' : ''}>
    <div class="pe"><button class="principal">${r.ligado ? 'Desligar' : 'Ligar'} ${esc(r.nome)}</button><button type="button" data-x="volta">Cancelar</button></div></form>` : ''}</li>`;

const chave = (id, nome, ligado, dados) => `<label class="opcao"><input type="checkbox" id="${id}"${ligado ? ' checked' : ''} ${dados}>${esc(nome)}</label>`;
const linhaTema = (t, i) => `<li>${chave(`t-${i}`, t.nome, t.alertas_ligados, `data-x="tema" data-t="${esc(t.tema)}"`)}
  ${t.rotinas.map((r, k) => `<div class="recuo">${chave(`t-${i}-${k}`, `Rotina: ${r.nome}`, r.ligada, `data-x="rotina" data-c="${esc(r.codigo)}" data-i="${esc(r.item_id ?? '')}"`)}</div>`).join('')}</li>`;

const linhaLimite = (c) => `<li><span>${esc(c.nome)}${c.mensal ? ' (mês)' : ''}</span><b${c.tom ? ' class="cuidado"' : ''}>${c.usado} de ${c.limite}</b>${barra(Math.min(c.usado, c.limite), c.limite)}</li>`;

export async function carregarFicha(e, alvo, aoMudar) {
  let d = null;
  let pedindo = null;
  let ocupado = false;
  const abertas = new Set();
  alvo.innerHTML = espera('Lendo ramos, avisos e limites');

  const buscar = async () => {
    const p = { p_cliente_id: e.id };
    const [ramos, avisos, cotas, envio] = await Promise.all([ler('fn_ramos_da_empresa', p), ler('fn_empresa_temas_listar', p), ler('fn_uso_empresa_cotas', p), ler('fn_config_email_automatico_obter', p)]);
    d = { ramos, avisos: temas(avisos), cotas: limites(cotas), robo: envio[0]?.comunicacoes_proativas === true };
  };
  const pintar = (nota = '') => {
    const cheios = d.cotas.filter((c) => c.tom).length;
    alvo.innerHTML = `<div class="secoes">
      ${secao('Ramos', d.ramos.filter((r) => r.ligado).length, `<ul class="lista">${d.ramos.map((r) => linhaRamo(r, pedindo)).join('')}</ul>`, abertas.has('Ramos'))}
      ${secao('Avisos e rotinas', d.robo ? d.avisos.filter((t) => t.alertas_ligados).length : 'robô desligado', `${chave('t-robo', 'Robô manda mensagens por conta própria', d.robo, 'data-x="robo"')}<p class="apoio">Desligado, ninguém desta empresa recebe avisos no WhatsApp. O robô segue respondendo.</p><h3 class="tambem">Temas</h3><p class="apoio">Vale na hora, no app e no robô desta empresa.</p><ul class="simples">${d.avisos.map(linhaTema).join('')}</ul>`, abertas.has('Avisos e rotinas'))}
      ${secao('Limites', cheios ? `${cheios} no fim` : 'ok', `<ul class="barras">${d.cotas.map(linhaLimite).join('')}</ul>`, abertas.has('Limites'))}</div>
      <p id="nota-ficha" role="status">${esc(nota)}</p>`;
  };
  alvo.addEventListener('toggle', (ev) => { const { s } = ev.target.dataset; if (s) abertas[ev.target.open ? 'add' : 'delete'](s); }, true);

  // Grava, relê e mostra. Se o banco recusar, a tela volta ao que está gravado.
  async function mudar(funcao, parametros, nota) {
    if (ocupado) return;
    ocupado = true;
    let fim = nota;
    try { await gravar(funcao, parametros); pedindo = null; } catch (x) { fim = `Não mudou. ${x.message}`; }
    try { await buscar(); } catch { fim += ' Feche e abra a ficha para ver.'; }
    ocupado = false;
    if (!alvo.isConnected) return;
    pintar(fim);
    if (fim === nota) aoMudar();
  }

  alvo.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-x]');
    if (!b || ocupado) return;
    pedindo = b.dataset.x === 'ramo' ? b.dataset.r : null;
    pintar();
    $('#f-motivo', alvo)?.focus();
  });
  alvo.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const r = d.ramos.find((x) => x.ramo === ev.target.dataset.r);
    mudar('fn_ramo_licenca_definir', { p_cliente_id: e.id, p_ramo: r.ramo, p_ligar: !r.ligado, p_expiracao: null, p_motivo: $('#f-motivo', alvo).value.trim() || null }, `${r.nome} ${r.ligado ? 'desligado' : 'ligado'}.`);
  });
  alvo.addEventListener('change', (ev) => {
    const { x, t, c, i } = ev.target.dataset;
    const sim = ev.target.checked;
    if (ocupado) { ev.target.checked = !sim; return; }
    if (x === 'robo') mudar('fn_comunicacoes_proativas_definir', { p_cliente_id: e.id, p_pessoa_id: null, p_ligado: sim }, sim ? 'Robô ligado para a empresa.' : 'Robô desligado para a empresa.');
    if (x === 'tema') mudar('fn_empresa_tema_alertas_definir', { p_cliente_id: e.id, p_tema: t, p_ligado: sim }, sim ? 'Avisos ligados.' : 'Avisos desligados.');
    if (x === 'rotina') {
      if (sim) mudar('fn_rotina_empresa_ligar', { p_cliente_id: e.id, p_subtipo_codigo: c }, 'Rotina ligada.');
      else mudar('fn_rotina_empresa_desligar', { p_item_id: i, p_motivo: 'Desligada no Raiz Gestão' }, 'Rotina desligada.');
    }
  });

  try { await buscar(); if (alvo.isConnected) pintar(); } catch (x) { if (alvo.isConnected) alvo.innerHTML = `<p class="falha" role="alert">Não consegui ler ramos, avisos e limites. ${esc(x.message)}</p>`; }
}

// Avisos do robô para uma pessoa: lê só quando a parte é aberta.
export function avisosDaPessoa(p, alvo) {
  let d = null;
  let confirmar = false;
  let ocupado = false;
  const abertos = new Set();
  const resumo = () => d.avisos.find((a) => a.codigo === RESUMO);
  const buscar = async () => { d = await ler('fn_pessoa_avisos_painel', { p_pessoa_id: p.pessoa_id }); };
  const pintar = (nota = '') => {
    const r = resumo();
    const nao = impedimento(d);
    const off = d.avisos.filter((a) => !a.empresa).length;
    alvo.innerHTML = `${nao ? `<p class="onde">${nao}</p>` : ''}${chave('p-robo', 'Recebe mensagens do robô', d.ligado, 'data-x="pessoa"')}
      ${r ? `${chave('p-resumo', 'Resumo dos avisos', r.ligado, 'data-x="resumo"')}${r.ligado ? `<div class="recuo"><label class="campo" for="p-ritmo">Quando</label><select id="p-ritmo" data-x="ritmo">${Object.entries(RITMOS).map(([k, n]) => `<option value="${k}"${k === r.ritmo ? ' selected' : ''}>${n}</option>`).join('')}</select>
        <p class="campo">Ramos no resumo${d.ramos.length ? '' : ': todos'}</p>${d.opcoes.map((o) => chave(`p-r-${o.codigo}`, o.nome, d.ramos.includes(o.codigo), `data-x="ramo" data-r="${esc(o.codigo)}"`)).join('')}</div>` : ''}` : '<p>O plano desta empresa não tem o resumo de avisos.</p>'}
      ${avisosPorTema(d.avisos).map(([t, l]) => `<details data-t="${esc(t)}"${abertos.has(t) ? ' open' : ''}><summary>${esc(t)} (${l.filter((a) => a.ligado).length} de ${l.length})</summary>${l.map((a, i) => chave(`p-a-${esc(t)}-${i}`, nomeAviso(a.nome), a.ligado, `data-x="aviso" data-c="${esc(a.codigo)}"`)).join('')}</details>`).join('')}
      <p class="apoio">Vale no app e no resumo.${off ? ` ${plural(off, 'aviso está desligado', 'avisos estão desligados')} para a empresa toda.` : ''}</p>
      ${confirmar ? `<div class="pedido"><p>Mandar agora no WhatsApp de ${esc(p.nome)}?</p><div class="pe"><button class="principal" data-x="mandar">Mandar</button><button data-x="volta">Cancelar</button></div></div>` : r && !nao ? '<button data-x="pedir">Mandar o resumo agora</button>' : ''}
      <p id="nota-pessoa" role="status">${esc(nota)}</p>`;
  };
  async function fazer(acao, nota) {
    if (ocupado) return;
    ocupado = true;
    let fim = nota;
    try { fim = await acao() || nota; } catch (x) { fim = `Não deu certo. ${x.message}`; }
    try { await buscar(); } catch { fim += ' Feche e abra a pessoa para ver.'; }
    ocupado = false;
    if (alvo.isConnected) pintar(fim);
  }
  const preferir = (a, x, nota) => fazer(() => gravar('fn_pessoa_comunicacoes_definir', { p_pessoa_id: p.pessoa_id, p_preferencias: [{ codigo: a.codigo, habilitado: a.ligado, frequencia: a.ritmo, ...x }] }).then(() => ''), nota);
  alvo.addEventListener('toggle', (ev) => { const { t } = ev.target.dataset; if (t) abertos[ev.target.open ? 'add' : 'delete'](t); }, true);
  alvo.addEventListener('change', (ev) => {
    const { x, r, c } = ev.target.dataset;
    const sim = ev.target.checked;
    if (ocupado) { pintar(); return; }
    if (x === 'pessoa') fazer(() => gravar('fn_comunicacoes_proativas_definir', { p_cliente_id: p.cliente_id, p_pessoa_id: p.pessoa_id, p_ligado: sim }).then(() => ''), sim ? 'Volta a receber.' : 'Não recebe mais.');
    if (x === 'resumo') preferir(resumo(), { habilitado: sim }, sim ? 'Resumo ligado.' : 'Resumo desligado.');
    if (x === 'ritmo') preferir(resumo(), { frequencia: ev.target.value }, `Resumo: ${RITMOS[ev.target.value].toLowerCase()}.`);
    if (x === 'aviso') preferir(d.avisos.find((a) => a.codigo === c), { habilitado: sim }, sim ? 'Aviso ligado.' : 'Aviso desligado.');
    if (x === 'ramo') fazer(() => gravar('fn_pessoa_alertas_ramos_definir', { p_pessoa_id: p.pessoa_id, p_ramos: sim ? [...d.ramos, r] : d.ramos.filter((k) => k !== r) }).then(() => ''), 'Ramos do resumo mudados.');
  });
  alvo.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-x]');
    if (!b || ocupado) return;
    confirmar = b.dataset.x === 'pedir';
    if (b.dataset.x === 'mandar') { pintar('Mandando.'); fazer(async () => { const r = await enviarResumo(p.pessoa_id); return `Enviado, com ${plural(r.total, 'aviso', 'avisos')}.`; }, ''); } else pintar();
  });
  alvo.innerHTML = espera('Lendo');
  buscar().then(() => { if (alvo.isConnected) pintar(); }).catch((x) => { if (alvo.isConnected) alvo.innerHTML = `<p class="falha" role="alert">Não consegui ler os avisos. ${esc(x.message)}</p>`; });
}

// Janela de convites: gera, copia e mostra quem já abriu.
export function abrirConvites(janela) {
  const w = janela(`<h2 id="j-t">Convites</h2><form id="f-conv"><label class="campo" for="c-nome">Quem vai receber</label><input id="c-nome" maxlength="120" required>
    <label class="campo" for="c-tipo">Tipo</label><select id="c-tipo">${Object.entries(TIPOS_CONVITE).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
    <label class="campo" for="c-dias">Validade</label><select id="c-dias"><option value="30">30 dias</option><option value="90">90 dias</option><option value="">Sem validade</option></select>
    <p id="nota-conv" role="status"></p><div class="pe"><button class="principal" id="b-conv">Gerar link</button><button type="button" id="b-fecha-conv">Fechar</button></div></form><div id="l-conv">${espera('Lendo')}</div>`);
  const nota = (t) => { $('#nota-conv', w).textContent = t; };
  const dia = (t) => ddmm(diaLocal(t));
  let lista = [];
  const copiar = async (link, inicio) => { try { await navigator.clipboard.writeText(link); nota(`${inicio} Link copiado.`); } catch { nota(`${inicio} ${link}`); } };
  const listar = async () => {
    try {
      lista = await ler('fn_convites_pessoais_listar', { p_cliente_id: null });
      $('#l-conv', w).innerHTML = lista.length ? `<ul class="lista">${lista.map((c, i) => `<li class="regra-l"><div><b>${esc(c.nome_convidado || 'Sem nome')}</b><small>${esc(nomeTipo(c.tipo))}, de ${dia(c.criado_em)}. ${c.acessos ? `Aberto ${plural(c.acessos, 'vez', 'vezes')}${c.acessos_em?.length ? `, última em ${dia(c.acessos_em.at(-1))}` : ''}` : 'Ainda não aberto'}</small></div>
        ${c.situacao === 'expirado' ? '<span class="etiqueta neutro">Expirado</span>' : `<button data-x="copiar" data-i="${i}">Copiar link</button>`}</li>`).join('')}</ul>` : '<p>Nenhum convite ainda.</p>';
    } catch (x) { $('#l-conv', w).innerHTML = `<p class="falha" role="alert">Não consegui ler os convites. ${esc(x.message)}</p>`; }
  };
  $('#b-fecha-conv', w).addEventListener('click', () => w.close());
  $('#l-conv', w).addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-x]');
    if (b) { const c = lista[Number(b.dataset.i)]; copiar(linkConvite(c.tipo, c.token), `${c.nome_convidado || 'Convite'}.`); }
  });
  $('#f-conv', w).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = $('#b-conv', w);
    const nome = $('#c-nome', w).value.trim();
    if (b.disabled || !nome) return;
    b.disabled = true;
    const tipo = $('#c-tipo', w).value;
    try {
      const token = await gravar('fn_convite_pessoal_criar', { p_nome_convidado: nome, p_tipo: tipo, p_cliente_id: null, p_dias_validade: Number($('#c-dias', w).value) || null, p_telefone: null });
      $('#c-nome', w).value = '';
      await copiar(linkConvite(tipo, token), `Convite de ${nome} criado.`);
      await listar();
    } catch (x) { nota(x.message); }
    b.disabled = false;
  });
  listar();
}
