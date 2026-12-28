// VERSÃO: v1.6.0 (28/12/2026)
import { carregarAvulsa, carregarNavegacao, carregarUso, esquecer, gravarAjustes, lerAjustes } from '../uso-dados.js';
import { naSemana, porFuncao, resumo, RESULTADOS, INTERVALO_MIN, resolveu } from '../sessoes.js';
import { alvosDaLeitura, noFiltro, porEmpresa } from '../navegacao.js';
import { conversa, ondeParou } from '../conversa.js';
import { montarOportunidades, PASSOS_BONS, TIPOS } from '../oportunidades.js';
import { $, barra, copiar, ddmm, diaCurto, esc, espera, falha, hora, plural } from '../ui.js';

const LOTE = 15;
let oportunidades = [];
const f = { semana: 'todas', pessoa: '', empresa: '', resultado: '', mostrar: LOTE };
let dados = null;
let naTela = () => false;

const noPeriodo = (l) => (f.semana === 'todas' ? l : naSemana(l, dados.semanas[f.semana]));
function celula(l, i, chave) {
  const s = naSemana(l, dados.semanas[i]);
  if (!s.length) return '<td><span class="vazio" aria-label="sem uso">·</span></td>';
  const ok = s.filter((x) => resolveu(x.resultado)).length;
  const tom = ok === s.length ? 'cheia' : ok ? 'meia' : 'nenhuma';
  return `<td><button class="cel ${tom}" data-a="celula" data-p="${esc(chave)}" data-e="${esc(l[0].pessoa.empresa)}" data-s="${i}" aria-label="${esc(l[0].pessoa.nome)}, ${esc(l[0].pessoa.empresa)}, semana de ${ddmm(dados.semanas[i].inicio)}: ${ok} de ${s.length} concluídas">${ok}/${s.length}</button></td>`;
}

function matriz(sessoes) {
  const m = new Map();
  for (const s of sessoes) m.set(s.pessoa.id, [...(m.get(s.pessoa.id) || []), s]);
  if (!m.size) return '<p>Ninguém usou nas últimas seis semanas.</p>';
  // uma linha por cadastro: a mesma pessoa em duas empresas aparece em duas linhas seguidas
  const total = (l) => sessoes.filter((s) => s.pessoa.chave === l[0].pessoa.chave).length;
  const linhas = [...m.values()].sort((a, b) => total(b) - total(a) || a[0].pessoa.chave.localeCompare(b[0].pessoa.chave) || b.length - a.length).map((l) => [l[0].pessoa.chave, l]);
  return `<div class="rola"><table class="matriz"><thead><tr><th scope="col">Pessoa</th>${dados.semanas.map((s) => `<th scope="col">${ddmm(s.inicio)}</th>`).join('')}</tr></thead><tbody>
    ${linhas.map(([k, l]) => `<tr><th scope="row"><button class="nome" data-a="pessoa" data-p="${esc(k)}" aria-pressed="${f.pessoa === k}">${esc(l[0].pessoa.nome)}</button><small>${esc(l[0].pessoa.empresa)}</small></th>${dados.semanas.map((_, i) => celula(l, i, k)).join('')}</tr>`).join('')}
    </tbody></table></div><p class="apoio">Sessões concluídas sobre o total, por semana iniciada na data. Toque para ver o que aconteceu.</p>`;
}

const passo = (x) => `<li class="${x.quem === 'App' ? 'app' : 'robo'}"><time>${hora(x.quando)}</time><div>${x.pessoa ? `<p class="fala pessoa">${esc(x.pessoa)}</p>` : ''}
  <p class="fala"><b>${x.quem}</b> ${esc(x.texto)}${x.vezes > 1 ? ` <small>${x.vezes} vezes</small>` : ''}</p>
  ${x.opcoes.length ? `<ul class="opcoes">${x.opcoes.slice(0, 6).map((o) => `<li>${esc(o)}</li>`).join('')}${x.opcoes.length > 6 ? `<li>mais ${x.opcoes.length - 6}</li>` : ''}</ul>` : ''}</div></li>`;

function sessao(s) {
  const onde = resolveu(s.resultado) ? null : ondeParou(s.eventos);
  const passos = conversa(s.eventos);
  return `<li class="item"><div class="linha"><span class="etiqueta ${RESULTADOS[s.resultado].tom}">${RESULTADOS[s.resultado].nome}</span><h3>${esc(s.pessoa.nome)}</h3></div>
  <p>${diaCurto(s.inicio)}, ${hora(s.inicio)}, ${s.minutos} min, ${s.canal}. ${esc(s.pessoa.empresa)}</p>
  ${s.funcoes.length ? `<ul class="funcoes">${s.funcoes.map((x) => `<li><b>${esc(x.nome)}</b> ${RESULTADOS[x.estado].nome.toLowerCase()}</li>`).join('')}</ul>` : ''}
  ${onde ? `<p class="onde"><b>Parou aqui:</b> “${esc(onde)}”${s.ultima ? ' Não voltou desde então.' : ''}</p>` : ''}
  ${passos.length ? `<details><summary>Ver a conversa</summary><ol class="tempo">${passos.map(passo).join('')}</ol></details>` : ''}</li>`;
}

const tituloDe = (x) => (x.tipo === 'sem_acao' ? TIPOS.sem_acao.nome : `${x.funcao}: ${TIPOS[x.tipo].nome.toLowerCase()}`);

const oportunidade = (x, i) => `<details class="assunto"><summary><span>${esc(tituloDe(x))}</span><b>${x.casos.length}</b></summary>
  <ul class="detalhe">${x.casos.map((c) => `<li><b>${esc(f.pessoa ? c.empresa : c.pessoa)}</b> ${diaCurto(c.quando)}, ${hora(c.quando)}. ${esc(c.texto)}</li>`).join('')}</ul>
  <button data-a="levar-op" data-i="${i}">Levar ao Claude</button></details>`;

const opcoes = (l, v, todos) => `<option value="">${todos}</option>${l.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}`;

const CHAVE_ABERTAS = 'raiz-gestao.uso-abertas';
let abertas = new Set(['quem']);
try { abertas = new Set(JSON.parse(localStorage.getItem(CHAVE_ABERTAS)) ?? ['quem']); } catch { /* sem armazenamento: começa no padrão */ }

function lembrar(id, aberta) {
  abertas[aberta ? 'add' : 'delete'](id);
  try { localStorage.setItem(CHAVE_ABERTAS, JSON.stringify([...abertas])); } catch { /* vale só agora */ }
}

// "toggle" não sobe pela página: só a fase de captura o vê daqui.
document.addEventListener('toggle', (ev) => {
  const { sec, fixa } = ev.target.dataset ?? {};
  if (sec && !fixa) lembrar(sec, ev.target.open);
}, true);

const secao = (id, titulo, n, corpo, fixa = false) => `<details class="secao" data-sec="${id}"${fixa ? ' data-fixa="1"' : ''}${fixa || abertas.has(id) ? ' open' : ''}><summary><h2 id="h-${id}">${titulo}</h2><b id="n-${id}">${n}</b></summary><div>${corpo}</div></details>`;

const quandoFoi = (n) => (f.semana === 'todas' ? 'em seis semanas' : f.semana === n - 1 ? 'nesta semana' : f.semana === n - 2 ? 'na semana passada' : `na semana de ${ddmm(dados.semanas[f.semana].inicio)}`);
const porNome = (a, b) => a[1].localeCompare(b[1], 'pt-BR');

function pintar(alvo) {
  const n = dados.semanas.length;
  const quando = quandoFoi(n);
  const comUso = dados.pessoas.filter((p) => p.dias > 0);
  const empresas = [...new Set(comUso.map((p) => p.empresa))].map((e) => [e, e]).sort(porNome);
  const daEmpresa = noFiltro(comUso, { empresa: f.empresa });
  if (f.pessoa && !daEmpresa.some((p) => p.chave === f.pessoa)) f.pessoa = '';
  const nomes = [...new Map(daEmpresa.map((p) => [p.chave, p.nome]))]
    .map(([k, nome]) => [k, daEmpresa.some((p) => p.chave === k && p.conta) ? nome : `${nome} (fora da conta)`]).sort(porNome);
  const filtrado = Boolean(f.pessoa || f.empresa);
  const cadastros = noFiltro(comUso, f);
  const foraDaConta = filtrado && !cadastros.some((p) => p.conta);
  const soNavegacao = foraDaConta && !f.pessoa;
  const separar = Boolean(f.pessoa && !f.empresa) && cadastros.length > 1;
  if (f.pessoa && !dados.avulsas.has(f.pessoa) && cadastros.some((p) => !p.conta)) { lerAvulsa(alvo, cadastros[0].nome); return; }
  const quem = [f.pessoa && cadastros[0].nome, f.empresa].filter(Boolean).join(', ');

  const todas = noFiltroSessoes([...dados.sessoes, ...(f.pessoa ? dados.avulsas.get(f.pessoa) ?? [] : [])]);
  const base = noPeriodo(todas);
  const r = resumo(base);
  const comResultado = base.filter((s) => !f.resultado || s.resultado === f.resultado);
  const lista = separar ? porEmpresa(comResultado, (s) => s.pessoa.empresa).flatMap(([, l]) => l) : comResultado;
  const funcoes = porFuncao(base);
  oportunidades = montarOportunidades(base);
  const usaram = new Set(base.map((s) => s.pessoa.empresa));
  const semUso = [...new Set(dados.pessoas.filter((p) => p.conta).map((p) => p.empresa))].filter((e) => !usaram.has(e));
  const fora = dados.pessoas.filter((p) => !p.conta).length;

  const contagem = r.pessoas ? `${plural(r.pessoas, 'pessoa usou', 'pessoas usaram')} ${quando}` : `Ninguém usou ${quando}`;
  const titulo = f.pessoa || soNavegacao ? `${esc(quem)}, ${quando}` : f.empresa ? `${esc(quem)}: ${contagem[0].toLowerCase()}${contagem.slice(1)}` : contagem;
  const abre = soNavegacao ? `Todos aqui ficam fora da conta de uso: aparece só a navegação. Para ver as sessões, escolha a pessoa.`
    : r.sessoes ? `${r.sessoes === 1 ? 'Foi' : 'Foram'} ${plural(r.sessoes, 'sessão', 'sessões')}: ${plural(r.concluidas, 'concluída', 'concluídas')}, ${r.emParte} em parte e ${r.sessoes - r.concluidas - r.emParte} sem concluir.` : 'Nenhuma sessão registrada.';
  const nota = foraDaConta && f.pessoa ? ' Fica fora dos números gerais.' : '';

  const navegacao = secao('nav', 'Por onde navegam no app', '', `<div id="navegacao">${espera('Lendo as telas abertas.')}</div>`, soNavegacao);
  const conta = secao('conta', 'Quem entra na conta', '', `<p>${plural(fora, 'cadastro ficou', 'cadastros ficaram')} de fora: os seus e os de teste.</p><button data-a="quem">Ajustar</button>
      <details class="regra"><summary>Como isto é calculado</summary><p>Uma sessão junta tudo o que a pessoa fez no app e no robô com menos de ${INTERVALO_MIN} minutos de intervalo.</p><p><b>Concluiu:</b> todas as funções usadas terminaram. <b>Em parte:</b> uma terminou e outra não. <b>Parou no meio:</b> o robô ficou esperando uma resposta que não veio.</p><p><b>Outro caminho:</b> parou em uma função e acertou o mesmo valor por outra. Conta como concluída.</p><p><b>Oportunidades:</b> o que não se resolveu, foi por outro caminho ou precisou de mais de ${PASSOS_BONS} respostas do robô.</p><p>Avisos enviados pelo robô não contam como uso.</p><p>O banco guarda o que o robô perguntou, mas quase nunca o que a pessoa digitou. Conteúdo de saúde não aparece.</p></details>`);
  const quadros = soNavegacao ? navegacao : `${secao('quem', 'Quem usou', new Set(todas.map((s) => s.pessoa.chave)).size, matriz(todas))}
    ${navegacao}
    ${secao('op', 'Oportunidades', oportunidades.length, oportunidades.length ? `<div class="assuntos">${oportunidades.map(oportunidade).join('')}</div>` : `<p>${base.length ? 'Tudo se resolveu em poucos passos.' : 'Nenhuma sessão no período.'}</p>`)}
    ${secao('ses', 'O que aconteceu', base.length, `<div class="filtros resultado"><select data-f="resultado" aria-label="Resultado">${opcoes(Object.entries(RESULTADOS).map(([k, x]) => [k, x.nome]), f.resultado, 'Todos os resultados')}</select></div>
      ${f.resultado ? `<p class="apoio">${plural(lista.length, 'sessão', 'sessões')} com este resultado.</p>` : ''}
      ${lista.length ? `<ul class="lista">${lista.slice(0, f.mostrar).map((s, i, l) => `${separar && l[i - 1]?.pessoa.empresa !== s.pessoa.empresa ? `<li class="item"><h3>${esc(s.pessoa.empresa)}</h3></li>` : ''}${sessao(s)}`).join('')}</ul>` : '<p>Nenhuma sessão com este filtro.</p>'}
      ${lista.length > f.mostrar ? `<button data-a="mais">Mostrar mais ${Math.min(LOTE, lista.length - f.mostrar)}</button>` : ''}`)}
    ${secao('fun', 'O que usou', funcoes.length, funcoes.length ? `${separar ? porEmpresa(base, (s) => s.pessoa.empresa).map(([e, l]) => [e, porFuncao(l)]).filter(([, l]) => l.length).map(([e, l]) => `<h3>${esc(e)}</h3>${barrasDeFuncao(l)}`).join('') : barrasDeFuncao(funcoes)}<p class="apoio">Sessões em que a função foi concluída, sobre as que tentaram.</p>` : '<p>Nenhuma função usada.</p>')}
    ${filtrado ? '' : secao('sem', `Empresas sem uso ${quando}`, semUso.length, semUso.length ? `<ul class="simples">${semUso.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p>Todas usaram.</p>')}`;

  alvo.innerHTML = `<h1 id="t-uso">${titulo}</h1>
    <p class="abre">${abre}${nota}</p>
    <div class="fichas" role="group" aria-label="Período">${[['todas', 'Seis semanas'], [n - 1, 'Esta semana'], [n - 2, 'Semana passada'], ...(f.semana < n - 2 ? [[f.semana, `Semana de ${ddmm(dados.semanas[f.semana].inicio)}`]] : [])].map(([k, t]) => `<button data-a="semana" data-s="${k}" aria-pressed="${f.semana === k}">${t}</button>`).join('')}</div>
    <div class="filtros"><select data-f="empresa" aria-label="Empresa">${opcoes(empresas, f.empresa, 'Todas as empresas')}</select><select data-f="pessoa" aria-label="Pessoa">${opcoes(nomes, f.pessoa, 'Todas as pessoas')}</select></div>
    ${filtrado ? '<button class="texto" data-a="limpar">Limpar filtro</button>' : ''}
    <div class="secoes">${quadros}${conta}</div>
    <p class="apoio rodape">Lido às ${hora(dados.lidoEm)}. <button class="texto" data-a="atualizar">Atualizar</button></p>`;
  pintarNavegacao($('#navegacao', alvo), $('#n-nav', alvo), filtrado, separar ? cadastros : null);
}

const barrasDeFuncao = (l) => `<ul class="barras">${l.slice(0, 12).map((x) => `<li><span>${esc(x.nome)}</span>${barra(x.concluidas, x.sessoes)}<b>${x.concluidas} de ${x.sessoes}</b></li>`).join('')}</ul>`;

async function lerAvulsa(alvo, nome) {
  const chave = f.pessoa;
  const vale = () => naTela() && f.pessoa === chave;
  alvo.innerHTML = `<h1 id="t-uso">${esc(nome)}</h1>${espera('Lendo as sessões.')}`;
  try {
    await carregarAvulsa(dados, chave);
    if (vale()) pintar(alvo);
  } catch (e) { if (vale()) alvo.innerHTML = `<h1 id="t-uso">${esc(nome)}</h1>${falha('as sessões', e)}`; }
}

const noFiltroSessoes = (l) => l.filter((s) => (!f.pessoa || s.pessoa.chave === f.pessoa) && (!f.empresa || s.pessoa.empresa === f.empresa));

const listaAberta = (titulo, l, vazio) => `<section><h3>${titulo}</h3>${l.length ? `<ul class="barras">${l.map((x) => `<li><span>${esc(x.nome)}</span>${barra(x.vezes, l[0].vezes)}<b>${plural(x.vezes, 'vez', 'vezes')}</b></li>`).join('')}</ul>` : `<p>${vazio}</p>`}</section>`;

// O filtro muda sem recarregar a tela: se o quadro já saiu da página, a resposta é descartada.
async function pintarNavegacao(quadro, numero, filtrado, cadastros) {
  const s = f.semana === 'todas' ? { inicio: dados.semanas[0].inicio, fim: dados.hoje } : dados.semanas[f.semana];
  try {
    const grupos = await Promise.all((cadastros ?? [null]).map(async (c) => {
      const [telas, ajuda] = await carregarNavegacao(s.inicio, s.fim, c ? [{ cliente: c.cliente, pessoa: c.id }] : alvosDaLeitura(dados.pessoas, f));
      return { empresa: c?.empresa, telas, ajuda };
    }));
    if (!quadro.isConnected) return;
    const comRegistro = grupos.filter((g) => !cadastros || g.telas.length || g.ajuda.length);
    const telas = comRegistro.reduce((t, g) => t + g.telas.length, 0);
    numero.textContent = comRegistro.some((g) => g.telas.length === 12) ? `${telas}+` : telas;
    quadro.innerHTML = `${comRegistro.map((g) => `${g.empresa ? `<h3 class="empresa-nav">${esc(g.empresa)}</h3>` : ''}<div class="duas">${listaAberta('Telas e painéis mais abertos', g.telas, 'Nenhuma tela registrada.')}${listaAberta('Explicações mais abertas', g.ajuda, 'Nenhuma explicação aberta.')}</div>`).join('') || '<p>Nenhuma tela registrada.</p>'}
      <p class="apoio">Registro começou em 28/12/2026.${f.pessoa ? '' : ` Conta todas as pessoas${filtrado ? ' da empresa' : ''}, inclusive as que ficam fora da conta de uso.`}</p>`;
  } catch (e) { if (quadro.isConnected) quadro.innerHTML = falha('a navegação', e); }
}

export async function telaUso(alvo, eu, aindaAqui) {
  naTela = aindaAqui;
  alvo.innerHTML = `<h1>Uso</h1>${espera('Montando as sessões das últimas seis semanas. Leva alguns segundos.')}`;
  try {
    dados = await carregarUso(eu);
    if (aindaAqui()) pintar(alvo);
  } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Uso</h1>${falha('o uso', e)}`; }
}

function quemConta() {
  const d = $('#janela');
  const l = [...dados.pessoas].sort((a, b) => (b.dias > 0) - (a.dias > 0) || a.empresa.localeCompare(b.empresa, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'));
  d.innerHTML = `<h2 id="j-t">Quem entra na conta</h2><p>Desmarque quem não deve aparecer no uso. Vale só neste aparelho e não muda nada no banco.</p>
    <form method="dialog"><ul class="marcar">${l.map((p) => `<li><label><input type="checkbox" value="${esc(p.id)}"${p.conta ? ' checked' : ''}><span><b>${esc(p.nome)}</b><small>${esc(p.empresa)}${p.motivo ? `. ${p.motivo}` : ''}${p.dias ? '' : '. Sem uso'}</small></span></label></li>`).join('')}</ul>
    <div class="pe"><button class="principal" value="ok">Aplicar</button><button value="x">Cancelar</button></div></form>`;
  d.showModal();
  d.onclose = () => {
    if (d.returnValue !== 'ok') return;
    const a = lerAjustes();
    for (const c of d.querySelectorAll('input')) {
      const p = dados.pessoas.find((x) => x.id === c.value);
      if (c.checked === (p.motivo === null)) delete a[p.id]; else a[p.id] = c.checked;
    }
    gravarAjustes(a);
    esquecer();
    document.dispatchEvent(new Event('recarregar'));
  };
}

export function acaoUso(alvo, el) {
  const { a, p, s, e } = el.dataset;
  const semana = s === 'todas' ? s : Number(s);
  let foco = '';
  if (a === 'semana') Object.assign(f, { semana, mostrar: LOTE });
  else if (a === 'pessoa') { Object.assign(f, { pessoa: f.pessoa === p ? '' : p, mostrar: LOTE }); foco = 't-uso'; }
  else if (a === 'celula') { Object.assign(f, { pessoa: p, empresa: e, semana, resultado: '', mostrar: LOTE }); lembrar('ses', true); foco = 'h-ses'; }
  else if (a === 'limpar') Object.assign(f, { semana: 'todas', pessoa: '', empresa: '', resultado: '', mostrar: LOTE });
  else if (a === 'mais') f.mostrar += LOTE;
  else if (a === 'levar-op') {
    const x = oportunidades[Number(el.dataset.i)];
    copiar(`Oportunidade no uso do Raiz: ${tituloDe(x)}\n\n${x.casos.map((c) => `- ${c.pessoa} (${c.empresa}), ${diaCurto(c.quando)} ${hora(c.quando)}: ${c.texto}`).join('\n')}\n\nInvestigue no banco e no código, só lendo, por que não se resolveu em poucos passos e me proponha a melhoria mais simples.`);
    return true;
  } else if (a === 'quem') { quemConta(); return true; }
  else if (el.dataset.f) Object.assign(f, { [el.dataset.f]: el.value, mostrar: LOTE });
  else return false;
  pintar(alvo);
  if (foco) $(`#${foco}`)?.scrollIntoView();
  else if (el.dataset.f) $(`[data-f=${el.dataset.f}]`)?.focus();
  return true;
}
