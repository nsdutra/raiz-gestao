// VERSÃO: v1.0.0 (29/12/2026)
import { gravar, ler } from '../banco.js';
import { ORIGENS, SEVERIDADES, SITUACOES, TIPOS, autorDe, classificar, contar, evento, ordenar, paragrafos, passa, prazo, precisaAutor } from '../demandas.js';
import { diaLocal, somaDias } from '../sessoes.js';
import { $, avisar, ddmm, esc, espera, falha, hora, plural } from '../ui.js';

const LOTE = 25;
const PARTES = { testes: 'Testes', chamados: 'Chamados', backlog: 'Backlog' };
let parte = 'testes';
const f = { origem: 'todas', tipo: '', situacao: 'abertas', busca: '', mostrar: LOTE };
let base = null;
let encerradas = null;
let ocupado = false;
const fichas = new Map(); // detalhe já lido, por demanda
const marcados = new Map(); // teste → { item, texto, codigo }
const abertos = new Set(); // demandas com os testes à mostra

const data = (d) => { const x = diaLocal(d); return `${ddmm(x)}/${x.slice(2, 4)}`; };
const PAGINA = 500; // o máximo que o banco devolve por vez

async function listarEmpresa(cliente, situacao) {
  const l = [];
  for (let de = 0; ; de += PAGINA) {
    const r = await ler('fn_demandas_listar', { p_cliente_id: cliente, p_situacao: situacao, p_limite: PAGINA, p_offset: de });
    l.push(...r.dados);
    if (r.dados.length < PAGINA) return l;
  }
}
async function ficha(id, reler = false) {
  if (reler || !fichas.has(id)) fichas.set(id, (await ler('fn_demanda_detalhe', { p_item_id: id })).dados);
  return fichas.get(id);
}

async function buscar(eu) {
  const hoje = diaLocal(new Date());
  const [painelEmpresas, pessoas, painel] = await Promise.all([ler('fn_empresas_painel'), ler('fn_lista_pessoas'), ler('fn_suporte_painel', { p_de: somaDias(hoje, -30) })]);
  const empresas = new Map(painelEmpresas.map((e) => [e.id, { id: e.id, nome: e.nome, teste: e.teste, matriz: e.matriz }]));
  const linhas = (await Promise.all([...empresas.keys()].map((id) => listarEmpresa(id, 'abertas')))).flat();
  // o documento do cliente entra na empresa da Raiz: o painel de suporte é quem sabe de quem ele é
  const documentos = new Map(painel.tickets.filter((t) => t.extracao_id).map((t) => [t.id, t.empresa]));
  const autores = new Map();
  fichas.clear();
  await Promise.all(linhas.filter((d) => precisaAutor(d, empresas)).map(async (d) => {
    try { autores.set(d.id, autorDe((await ficha(d.id)).linha_do_tempo, d.cliente_nome, pessoas, eu.cadastros.map((c) => c.nome))); } catch { /* sem o autor, continua valendo como pedido do cliente */ }
  }));
  const ctx = { empresas, documentos, autores };
  const sla = new Map(painel.tickets.map((t) => [t.id, t]));
  const completar = (d) => ({ ...d, ...(sla.has(d.id) ? { sla_resolucao_ate: sla.get(d.id).sla_resolucao_ate, severidade: sla.get(d.id).severidade, estourado: sla.get(d.id).estourado, primeira_resposta_em: sla.get(d.id).primeira_resposta_em } : {}), de: classificar(d, ctx) });
  base = { abertas: linhas.map(completar), completar, empresas, kpis: painel.kpis, lidoEm: new Date() };
  encerradas = null;
}

const selo = (d) => (d.de.grupo === 'cliente' ? `<span class="selo cliente">CLIENTE</span><b class="selo-emp">${esc(d.de.empresa)}</b>` : d.de.grupo === 'sobre' ? `<span class="selo sobre">Sobre cliente</span><b class="selo-emp">${esc(d.de.empresa)}</b>` : d.de.como ? `<span class="selo interna">${esc(d.de.como)}</span>` : '');
const linhaSelo = (d) => { const s = selo(d); return s ? `<p class="origem">${s}</p>${d.de.grupo === 'raiz' ? '' : `<small>${esc(d.de.como)}</small>`}` : ''; };
const classe = (d) => `demanda ${d.de.grupo === 'cliente' ? 'do-cliente' : d.de.grupo === 'sobre' ? 'sobre-cliente' : ''}`;

const daParte = () => (parte === 'testes' ? base.abertas.filter((d) => d.testes_abertos > 0)
  : parte === 'chamados' ? base.abertas.filter((d) => d.subtipo === 'suporte')
    : f.situacao === 'encerradas' ? encerradas ?? [] : base.abertas);
const filtroDaParte = () => (parte === 'backlog' ? f : { ...f, tipo: '', situacao: 'abertas' });

function testeLinha(d, t) {
  const m = marcados.has(t.id) ? ' checked' : '';
  return `<li class="teste"><label><input type="checkbox" data-f="teste" data-p="${esc(d.id)}" value="${esc(t.id)}"${m}><span><b>${esc(t.codigo || 'Teste')}</b> <small>${data(t.criado_em)}</small><br>${esc(t.teste)}${t.resultado ? `<br><small class="cuidado">Falhou antes: ${esc(t.resultado)}</small>` : ''}</span></label></li>`;
}
function linhaTestes(d) {
  const x = abertos.has(d.id) ? fichas.get(d.id) : null;
  const l = x?.testes.filter((t) => t.status === 'aberto') ?? [];
  return `<li class="${classe(d)}">${linhaSelo(d)}<button class="nome" data-a="testes" data-p="${esc(d.id)}" aria-expanded="${abertos.has(d.id)}">${abertos.has(d.id) ? '▾' : '▸'} ${esc(d.titulo)}<small>${plural(d.testes_abertos, 'teste', 'testes')}, atualizada em ${data(d.atualizado_em)}</small></button>
    ${abertos.has(d.id) ? (x ? `<ul>${l.map((t) => testeLinha(d, t)).join('')}</ul><p>${l.length > 1 ? `<button class="texto" data-a="marcar" data-p="${esc(d.id)}">${l.every((t) => marcados.has(t.id)) ? 'Desmarcar' : 'Marcar'} todos</button>` : ''}<button class="texto" data-a="ficha" data-p="${esc(d.id)}">Ver a demanda</button></p>` : espera('Lendo os testes.')) : ''}</li>`;
}
function linhaDemanda(d) {
  const agora = new Date();
  const p = d.subtipo === 'suporte' && d.ativo ? prazo(d, agora) : null;
  const st = d.situacao === 'atrasada' ? ['agora', 'Atrasada'] : d.situacao === 'em_testes' ? ['', 'Em testes'] : d.situacao === 'encerrada' ? ['', 'Encerrada'] : null;
  const partes = [parte === 'chamados' ? '' : TIPOS[d.subtipo], d.severidade && SEVERIDADES[d.severidade], `aberta em ${data(d.criado_em)}`, parte === 'chamados' && !d.primeira_resposta_em && 'sem resposta'].filter(Boolean).join(', ');
  return `<li class="${classe(d)}">${linhaSelo(d)}<div class="linha-d"><button class="nome" data-a="ficha" data-p="${esc(d.id)}">${esc(d.titulo)}<small>${esc(partes[0].toUpperCase() + partes.slice(1))}</small></button>${parte === 'chamados' && p ? `<span class="etiqueta ${p.tom}">${p.texto}</span>` : st ? `<span class="etiqueta ${st[0]}">${st[1]}</span>` : ''}</div></li>`;
}

// O recado que aparece nas três partes: o que é de cliente nunca depende de filtro para ser visto.
function destaque() {
  const l = base.abertas.filter((d) => d.de.grupo === 'cliente');
  if (!l.length) return '<p class="sem-cliente">Nada de cliente em aberto.</p>';
  const por = new Map();
  for (const d of l) por.set(d.de.empresa, (por.get(d.de.empresa) || 0) + 1);
  return `<div class="caixa-cliente"><div><span class="selo cliente">CLIENTE</span> <b>${plural(l.length, 'item em aberto', 'itens em aberto')}</b><p>${[...por].sort((a, b) => b[1] - a[1]).map(([e, n]) => `${esc(e)} (${n})`).join(', ')}</p></div><button data-a="so-cliente">Ver</button></div>`;
}

function corpo() {
  const doGrupo = daParte();
  const l = ordenar(doGrupo.filter((d) => passa(d, filtroDaParte())), parte === 'chamados');
  if (parte === 'backlog' && f.situacao === 'encerradas' && !encerradas) return espera('Lendo as encerradas.');
  if (!l.length) return '<p>Nada aqui com este filtro.</p>';
  const ver = l.slice(0, f.mostrar);
  const grupos = [['cliente', 'Do cliente'], ['sobre', 'Sobre clientes'], ['raiz', 'Internas']].map(([k, t]) => [k, t, ver.filter((d) => d.de.grupo === k), l.filter((d) => d.de.grupo === k).length]).filter((g) => g[2].length);
  return `${grupos.map(([k, t, g, n]) => `<h2 class="grupo-d ${k}">${t} <b>${n}</b></h2><ul class="lista">${g.map(parte === 'testes' ? linhaTestes : linhaDemanda).join('')}</ul>`).join('')}${l.length > f.mostrar ? `<p><button data-a="mais">Mostrar mais ${Math.min(LOTE, l.length - f.mostrar)}</button></p>` : ''}`;
}
const barraTestes = () => (marcados.size ? `<div class="lote" role="region" aria-label="Testes marcados"><b>${plural(marcados.size, 'teste marcado', 'testes marcados')}</b><div><button data-a="tratar" data-p="aprovar">Ok</button><button data-a="tratar" data-p="reprovar">Falhou</button><button data-a="tratar" data-p="cancelar">Cancelar</button><button data-a="desmarcar">Desmarcar</button></div></div>` : '');
const resumo = () => (parte === 'testes' ? `${plural(base.abertas.reduce((n, d) => n + d.testes_abertos, 0), 'teste esperando', 'testes esperando')} você, em ${plural(daParte().length, 'demanda', 'demandas')}. Toque na demanda para ver os testes.`
  : parte === 'chamados' ? `${plural(daParte().length, 'chamado aberto', 'chamados abertos')}: ${base.kpis.estourados} com prazo vencido e ${base.kpis.sem_resposta} sem resposta.`
    : `${plural(base.abertas.length, 'demanda aberta', 'demandas abertas')}.`);
const opcoes = (o, v, todas) => `${todas ? `<option value="">${todas}</option>` : ''}${Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}`;

function atualizar(alvo) { $('#corpo-d', alvo).innerHTML = corpo(); $('#barra-d', alvo).innerHTML = barraTestes(); }

function pintar(alvo) {
  const n = { testes: base.abertas.filter((d) => d.testes_abertos > 0).length, chamados: base.abertas.filter((d) => d.subtipo === 'suporte').length, backlog: base.abertas.length };
  const c = contar(daParte().filter((d) => passa(d, { ...filtroDaParte(), origem: 'todas', busca: '' })));
  alvo.innerHTML = `<h1>Demandas</h1>${destaque()}
    <div class="fichas" role="group" aria-label="Parte">${Object.entries(PARTES).map(([k, t]) => `<button data-a="parte" data-p="${k}" aria-pressed="${k === parte}">${t} ${n[k]}</button>`).join('')}</div>
    <p class="abre">${resumo()}</p>
    <div class="fichas miudas" role="group" aria-label="De onde veio">${Object.entries(ORIGENS).filter(([k]) => c[k] || k === f.origem || k === 'todas').map(([k, t]) => `<button data-a="origem" data-p="${k}" aria-pressed="${k === f.origem}">${t} ${c[k]}</button>`).join('')}</div>
    <div class="barra-f"><input type="search" id="busca-d" placeholder="Título, empresa ou código" aria-label="Buscar demanda" value="${esc(f.busca)}">${parte === 'testes' ? '' : `<button data-a="nova">Nova</button>`}</div>
    ${parte === 'backlog' ? `<div class="filtros"><select data-f="tipo" aria-label="Tipo">${opcoes(TIPOS, f.tipo, 'Todos os tipos')}</select><select data-f="situacao" aria-label="Situação">${opcoes(SITUACOES, f.situacao)}</select></div>` : ''}
    <div id="corpo-d">${corpo()}</div><div id="barra-d">${barraTestes()}</div>
    <p class="apoio rodape">Lido às ${hora(base.lidoEm)}. <button class="texto" data-a="atualizar">Atualizar</button></p>`;
  $('#busca-d', alvo).addEventListener('input', (ev) => { f.busca = ev.target.value; f.mostrar = LOTE; atualizar(alvo); });
}

let quem = null;
export async function telaDemandas(alvo, eu, aindaAqui) {
  quem = eu;
  alvo.innerHTML = `<h1>Demandas</h1>${espera('Lendo as demandas de todas as empresas.')}`;
  try { await buscar(eu); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Demandas</h1>${falha('as demandas', e)}`; }
}
const aqui = () => location.hash === '#demandas';
async function reler(alvo, texto) {
  const eraEncerradas = encerradas !== null && f.situacao === 'encerradas';
  try { await buscar(quem); if (eraEncerradas) await lerEncerradas(); if (aqui()) pintar(alvo); } catch { texto += ' Não consegui reler a lista.'; }
  avisar(texto);
}
async function lerEncerradas() {
  encerradas = (await Promise.all([...base.empresas.keys()].map((id) => listarEmpresa(id, 'encerradas')))).flat().map(base.completar);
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
const PE = (ok) => `<div class="pe"><button class="principal" value="ok">${ok}</button><button value="x" formnovalidate>Cancelar</button></div>`;
const achar = (id) => base.abertas.find((d) => d.id === id) ?? encerradas?.find((d) => d.id === id);

async function abrirFicha(id) {
  const d = achar(id);
  if (!d) return;
  let x;
  try { x = await ficha(id, true); } catch (e) { avisar(e.message); return; }
  const testes = x.testes.filter((t) => t.status === 'aberto').length;
  const datas = x.ocorrencias.filter((o) => o.status === 'aberto');
  const p = d.subtipo === 'suporte' && d.ativo ? prazo(d, new Date()) : null;
  janela(`<div class="topo-ficha ${d.de.grupo === 'cliente' ? 'do-cliente' : ''}">${linhaSelo(d)}<h2 id="j-t">${esc(d.titulo)}</h2></div>
    <p class="apoio">${esc([TIPOS[d.subtipo], d.severidade && SEVERIDADES[d.severidade], p?.texto, d.ativo ? '' : 'Encerrada', `código ${d.id.slice(0, 8)}`].filter(Boolean).join(', '))}</p>
    ${paragrafos(x.descricao).map((t) => `<p>${esc(t)}</p>`).join('')}
    ${testes ? `<p><button data-a="ir-testes" data-p="${esc(id)}">${plural(testes, 'teste esperando', 'testes esperando')}</button></p>` : ''}
    ${datas.length ? `<h3 class="tambem">Datas combinadas</h3><ul class="simples">${datas.map((o) => `<li>${ddmm(o.data)}/${o.data.slice(2, 4)}: ${esc(o.descricao)}</li>`).join('')}</ul>` : ''}
    <details class="historia"${x.linha_do_tempo.length < 6 ? ' open' : ''}><summary>História (${x.linha_do_tempo.length})</summary><ul class="simples">${x.linha_do_tempo.map(evento).map((e) => `<li><small>${data(e.quando)}, ${hora(e.quando)}. ${esc(e.quem)}</small><br><b>${esc(e.fez)}</b>${paragrafos(e.texto).map((t) => `<br>${esc(t)}`).join('')}</li>`).join('')}</ul></details>
    <div class="fichas">${d.ativo ? `${d.subtipo === 'suporte' ? `<button class="principal" data-a="escrever" data-k2="responder" data-p="${esc(id)}">Responder</button><button data-a="severidade" data-p="${esc(id)}">Mudar gravidade</button>` : ''}<button data-a="escrever" data-k2="anotar" data-p="${esc(id)}">Anotar</button><button data-a="encerrar" data-p="${esc(id)}"${testes ? ' disabled' : ''}>Encerrar</button>` : `<button data-a="reabrir" data-p="${esc(id)}">Reabrir</button>`}</div>
    ${d.ativo && testes ? '<p class="apoio">Só encerra depois de tratar os testes.</p>' : ''}<form method="dialog" class="pe"><button>Fechar</button></form>`);
}

function escrever(d, modo, alvo) {
  const resp = modo === 'responder';
  janela(`<h2 id="j-t">${resp ? 'Responder' : 'Anotar'}</h2>${linhaSelo(d)}<p>${esc(d.titulo)}</p>${resp ? '<p class="onde">A resposta fica registrada no chamado e conta como primeira resposta. <b>Não envia mensagem ao cliente.</b></p>' : ''}
    <form method="dialog"><label class="campo" for="texto-d">${resp ? 'Resposta' : 'Nota'}</label><textarea id="texto-d" rows="5" minlength="3" required></textarea>${PE('Registrar')}</form>`, async (r, j) => {
    const t = $('#texto-d', j).value.trim();
    if (r !== 'ok' || t.length < 3) return;
    try {
      if (resp) await gravar('fn_demanda_responder', { p_item_id: d.id, p_texto: t }); else await gravar('fn_demanda_atualizar', { p_item_id: d.id, p_nota: t });
      await reler(alvo, resp ? 'Resposta registrada.' : 'Nota registrada.');
    } catch (e) { avisar(`Não registrei. ${e.message}`); }
  });
}

function severidade(d, alvo) {
  janela(`<h2 id="j-t">Mudar gravidade</h2><p>${esc(d.titulo)}</p><form method="dialog"><label class="campo" for="sev-d">Gravidade</label><select id="sev-d">${opcoes(SEVERIDADES, d.severidade || 'alta')}</select><p class="apoio">O prazo é refeito pela nova gravidade, contado da abertura.</p>${PE('Mudar')}</form>`, async (r, j) => {
    const v = $('#sev-d', j).value;
    if (r !== 'ok' || v === d.severidade) return;
    try { await gravar('fn_demanda_atualizar', { p_item_id: d.id, p_severidade: v }); await reler(alvo, 'Gravidade mudada.'); } catch (e) { avisar(`Nada mudou. ${e.message}`); }
  });
}

function encerrar(d, alvo) {
  janela(`<h2 id="j-t">Encerrar</h2>${linhaSelo(d)}<p>${esc(d.titulo)}</p><form method="dialog">${d.qtd_abertas ? `<label class="campo" for="datas-d">${plural(d.qtd_abertas, 'data combinada em aberto', 'datas combinadas em aberto')}</label><select id="datas-d"><option value="concluir">Marcar como feitas</option><option value="cancelar">Cancelar</option></select>` : ''}
    <label class="campo" for="motivo-d">Como terminou</label><input id="motivo-d" maxlength="200" required placeholder="Fica no registro">${PE('Encerrar')}</form>`, async (r, j) => {
    const m = $('#motivo-d', j).value.trim();
    if (r !== 'ok' || !m) return;
    try {
      const x = await gravar('fn_demanda_encerrar', { p_item_id: d.id, p_decisao_abertas: $('#datas-d', j)?.value ?? null, p_motivo: m });
      if (x.acao === 'encerrada' || x.acao === 'sem_alteracao') await reler(alvo, 'Demanda encerrada.'); else await reler(alvo, `Não encerrei. ${x.acao === 'em_testes' ? 'Ainda há teste esperando.' : 'Há data combinada em aberto: tente de novo.'}`);
    } catch (e) { avisar(`Não encerrei. ${e.message}`); }
  });
}

function nova(alvo) {
  const l = [...base.empresas.values()].sort((a, b) => Number(b.matriz) - Number(a.matriz) || a.nome.localeCompare(b.nome, 'pt-BR'));
  janela(`<h2 id="j-t">Nova demanda</h2><form method="dialog"><label class="campo" for="n-tipo">Tipo</label><select id="n-tipo">${opcoes(TIPOS, parte === 'chamados' ? 'suporte' : 'produto')}</select>
    <label class="campo" for="n-emp">Empresa</label><select id="n-emp">${l.map((e) => `<option value="${esc(e.id)}">${e.matriz ? 'Raiz (interna)' : esc(e.nome)}</option>`).join('')}</select>
    <label class="campo" for="n-tit">Título</label><input id="n-tit" minlength="3" maxlength="200" required><label class="campo" for="n-desc">O que é e por quê</label><textarea id="n-desc" rows="4"></textarea>
    <div id="n-sev-bloco"><label class="campo" for="n-sev">Gravidade</label><select id="n-sev">${opcoes(SEVERIDADES, 'alta')}</select></div>${PE('Registrar')}</form>`, (r, j) => {
    if (r !== 'ok') return;
    const tipo = $('#n-tipo', j).value;
    registrar({ p_cliente_id: $('#n-emp', j).value, p_subtipo: tipo, p_titulo: $('#n-tit', j).value.trim(), p_descricao: $('#n-desc', j).value.trim() || null, p_severidade: tipo === 'suporte' ? $('#n-sev', j).value : null }, alvo);
  });
  const mostrar = () => { $('#n-sev-bloco').hidden = $('#n-tipo').value !== 'suporte'; };
  $('#n-tipo').addEventListener('change', mostrar);
  mostrar();
}
async function registrar(p, alvo) {
  try {
    const x = await gravar('fn_demanda_criar', p);
    if (x.acao === 'semelhantes_encontrados') {
      janela(`<h2 id="j-t">Já existe parecida</h2><ul class="simples">${x.dados.map((d) => `<li>${esc(d.titulo)}</li>`).join('')}</ul><p>Quer registrar assim mesmo?</p><form method="dialog">${PE('Registrar mesmo assim')}</form>`, (r) => { if (r === 'ok') registrar({ ...p, p_forcar: true }, alvo); });
      return;
    }
    await reler(alvo, 'Demanda registrada.');
  } catch (e) { avisar(`Não registrei. ${e.message}`); }
}

function tratar(resultado, alvo) {
  const l = [...marcados].map(([id, m]) => ({ id, ...m }));
  if (!l.length) return;
  const t = { aprovar: ['Ok', 'Marcar como ok', 'Observação'], reprovar: ['Falhou', 'Registrar falha', 'O que aconteceu'], cancelar: ['Cancelar', 'Cancelar testes', 'Por que sai da lista'] }[resultado];
  janela(`<h2 id="j-t">${t[0]}: ${plural(l.length, 'teste', 'testes')}</h2><p>${l.map((m) => esc(m.codigo)).join(', ')}</p>${resultado === 'reprovar' ? '<p>O teste continua na lista, com o que aconteceu.</p>' : ''}<form method="dialog"><label class="campo" for="res-d">${t[2]}${resultado === 'aprovar' ? ' (opcional)' : ''}</label><textarea id="res-d" rows="3"${resultado === 'aprovar' ? '' : ' required'}></textarea>
    <div class="pe"><button class="principal" value="ok">${t[1]}</button><button value="x" formnovalidate>Voltar</button></div></form>`, async (r, j) => {
    const texto = $('#res-d', j).value.trim();
    if (r !== 'ok' || (resultado !== 'aprovar' && !texto) || ocupado) return;
    ocupado = true;
    avisar('Gravando.');
    const erros = [];
    let feitos = 0;
    // um por vez: os testes de uma demanda ficam juntos no mesmo registro, e dois ao mesmo tempo se apagariam
    for (const m of l) {
      try { await gravar('fn_demanda_teste_tratar', { p_item_id: m.item, p_teste_id: m.id, p_resultado: resultado, p_texto: texto || null }); marcados.delete(m.id); feitos += 1; } catch (e) { erros.push(`${m.codigo}: ${e.message}`); }
    }
    ocupado = false;
    const mexidas = [...new Set(l.map((m) => m.item))];
    await reler(alvo, `${plural(feitos, 'teste registrado', 'testes registrados')}.${erros.length ? ` Falhou: ${erros.join('. ')}` : ''}`);
    await Promise.all([...abertos].map((id) => ficha(id).catch(() => null)));
    if (!aqui()) return;
    atualizar(alvo);
    const prontas = mexidas.map(achar).filter((d) => d && d.testes_abertos === 0);
    if (prontas.length === 1 && !erros.length) encerrar(prontas[0], alvo);
  });
}

export async function acaoDemandas(alvo, el) {
  if (!base || ocupado) return;
  const { a, p, k2, f: campo } = el.dataset;
  if (campo === 'teste') {
    const t = fichas.get(p)?.testes.find((x) => x.id === el.value);
    if (el.checked && t) marcados.set(t.id, { item: p, codigo: t.codigo || 'Teste' }); else marcados.delete(el.value);
    $('#barra-d', alvo).innerHTML = barraTestes();
  } else if (campo === 'tipo' || campo === 'situacao') {
    f[campo] = el.value;
    f.mostrar = LOTE;
    pintar(alvo);
    if (campo === 'situacao' && el.value === 'encerradas' && !encerradas) { try { await lerEncerradas(); if (aqui()) pintar(alvo); } catch (e) { avisar(e.message); } }
  } else if (a === 'parte') { parte = p; Object.assign(f, { mostrar: LOTE, tipo: '', situacao: 'abertas' }); pintar(alvo); }
  else if (a === 'origem') { f.origem = p; f.mostrar = LOTE; pintar(alvo); }
  else if (a === 'so-cliente') { parte = 'backlog'; Object.assign(f, { origem: 'cliente', tipo: '', situacao: 'abertas', busca: '', mostrar: LOTE }); pintar(alvo); }
  else if (a === 'mais') { f.mostrar += LOTE; atualizar(alvo); }
  else if (a === 'testes' || a === 'ir-testes') {
    if (a === 'ir-testes') { $('#janela').close(); parte = 'testes'; Object.assign(f, { origem: 'todas', busca: achar(p)?.titulo ?? '', mostrar: LOTE }); abertos.add(p); pintar(alvo); } else { abertos[abertos.has(p) ? 'delete' : 'add'](p); atualizar(alvo); }
    if (abertos.has(p) && !fichas.has(p)) { try { await ficha(p); } catch (e) { abertos.delete(p); avisar(e.message); } if (aqui()) atualizar(alvo); }
  } else if (a === 'marcar') {
    const l = fichas.get(p).testes.filter((t) => t.status === 'aberto');
    const todos = l.every((t) => marcados.has(t.id));
    for (const t of l) if (todos) marcados.delete(t.id); else marcados.set(t.id, { item: p, codigo: t.codigo || 'Teste' });
    atualizar(alvo);
  } else if (a === 'desmarcar') { marcados.clear(); atualizar(alvo); }
  else if (a === 'tratar') tratar(p, alvo);
  else if (a === 'ficha') abrirFicha(p);
  else if (a === 'nova') nova(alvo);
  else if (a === 'escrever') escrever(achar(p), k2, alvo);
  else if (a === 'severidade') severidade(achar(p), alvo);
  else if (a === 'encerrar') encerrar(achar(p), alvo);
  else if (a === 'reabrir') { try { await gravar('fn_demanda_reabrir', { p_item_id: p }); $('#janela').close(); await reler(alvo, 'Demanda reaberta.'); } catch (e) { avisar(e.message); } }
}
