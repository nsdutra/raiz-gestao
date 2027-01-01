// VERSÃO: v1.1.0 (01/01/2027)
import { gravar, ler } from '../banco.js';
import * as P from '../plataforma.js';
import { PROVEDOR } from '../atencao.js';
import { $, avisar, barra, copiar, ddmm, dolar, esc, espera, falha, plural } from '../ui.js';

let d = null;
let ia = [];
let parte = 'ia';

const quando = (t) => (t ? `${ddmm(t.slice(0, 10))}, ${t.slice(11)}` : '');
const data = (x) => (x ? `${ddmm(x)}/${x.slice(0, 4)}` : 'sem data');
const etiqueta = (tom, nome) => `<span class="etiqueta ${tom}">${nome}</span>`;
const linha = (titulo, texto, fim) => `<li class="regra-l"><div><b>${titulo}</b><small>${texto}</small></div>${fim}</li>`;

const corpo = {
  ia() {
    const meses = P.porMes(d.meses);
    const maior = Math.max(...meses.map((m) => m.usd), 0.01);
    return `<ul class="lista">${ia.map((p) => {
      const lim = Number(p.limite_mensal_usd || 0);
      const gasto = Number(p.gasto_mes_usd || 0);
      return linha(esc(PROVEDOR[p.provedor] || p.provedor), `${dolar(gasto)} no mês${lim ? ` de ${dolar(lim)}` : ', sem limite'}. ${plural(p.chamadas_24h, 'chamada', 'chamadas')} em 24 h${p.falhas_24h ? `, ${plural(p.falhas_24h, 'falha', 'falhas')}` : ''}.${lim ? barra(Math.min(gasto, lim), lim) : ''}`,
        `${etiqueta(p.estado === 'ok' ? 'ok' : 'agora', p.estado === 'ok' ? 'Ok' : 'Com problema')}<button data-a="limite" data-p="${esc(p.provedor)}">Limite</button>`);
    }).join('')}</ul>
    <h2>Gasto por mês</h2><ul class="barras">${meses.map((m) => `<li><span>${P.nomeMes(m.mes)}</span><b>${dolar(m.usd)}</b>${barra(m.usd, maior)}</li>`).join('')}</ul>
    <h2>Por função, em 30 dias</h2><ul class="lista">${P.porFuncao(d.funcoes).map((f) => linha(esc(f.nome), `${plural(f.chamadas, 'chamada', 'chamadas')}${f.falhas ? `, ${plural(f.falhas, 'falha', 'falhas')}` : ''}`, `<b>${dolar(f.usd)}</b>`)).join('')}</ul>
    <h2>Falhas em 30 dias</h2>${d.falhas.length ? `<ul class="lista">${d.falhas.map((f) => linha(esc(P.nomeFuncao(f.origem)), `${esc(P.nomeErro(f))}, ${plural(f.vezes, 'vez', 'vezes')}`, `<small>${quando(f.ultima)}</small>`)).join('')}</ul><p><button data-a="levar-ia">Levar ao Claude</button></p>` : '<p>Nenhuma.</p>'}
    <p class="apoio">Valores estimados pela tabela de preços dos modelos.</p>`;
  },
  rotinas: () => `<h2>Fontes de dados</h2><ul class="lista">${(d.fontes || []).map((f) => {
    const s = P.situacaoFonte(f);
    return linha(esc(f.fonte), `${f.ultimo_ok ? `Última resposta boa: ${quando(f.ultimo_ok)}` : 'Sem resposta boa em 30 dias'}${Number(f.falhas_30d) ? `. ${plural(f.falhas_30d, 'falha', 'falhas')} em 30 dias` : ''}${f.erro ? `<br>${esc(f.erro)}` : ''}`,
      `${etiqueta(s.tom, s.nome)}${s.tom === 'ok' ? '' : `<button data-a="levar-fonte" data-p="${esc(f.fonte)}">Levar ao Claude</button>`}`);
  }).join('')}</ul><h2>Rotinas</h2><ul class="lista">${P.ordenarRotinas(d.rotinas).map((r) => {
    const [tom, nome] = P.RESULTADOS[r.resultado];
    const mais = [r.itens ? `${plural(r.itens, 'item', 'itens')} com erro` : '', r.falhas_30d ? `${plural(r.falhas_30d, 'falha', 'falhas')} em 30 dias` : '', r.ligada ? '' : 'desligada'].filter(Boolean).join('. ');
    return linha(esc(P.nomeRotina(r.codigo)), `${esc(P.agenda(r.agenda))}${r.ultima ? `. Última: ${quando(r.ultima)}` : ''}${mais ? `. ${mais}` : ''}${r.erro ? `<br>${esc(r.erro)}` : ''}`,
      `${etiqueta(tom, nome)}${tom === 'agora' || tom === 'atencao' ? `<button data-a="levar-rotina" data-p="${esc(r.codigo)}">Levar ao Claude</button>` : ''}`);
  }).join('')}</ul><p class="apoio">“Disparou” quer dizer que a rotina começou, mas ela não registra como terminou.</p>`,
  vencimentos() {
    const falta = P.semCadastro(d.vencimentos);
    return `<ul class="lista">${d.vencimentos.map((v) => {
      const s = P.prazo(v, d.hoje);
      const errado = P.avisoErrado(v);
      return linha(esc(v.titulo), `${v.recorrente ? 'Todo mês, próximo em' : 'Vence em'} ${data(v.vence)}${errado ? `<br><b class="cuidado">O app vai avisar por ${data(v.aviso)}.</b>` : ''}`,
        `${etiqueta(s.tom, s.nome)}${errado ? `<button data-a="acertar" data-p="${esc(v.id)}">Acertar aviso</button>` : ''}${v.recorrente ? '' : `<button data-a="vencimento" data-p="${esc(v.id)}">Mudar data</button>`}`);
    }).join('')}</ul>
    ${falta.length ? `<h2>Sem vencimento cadastrado</h2><ul class="lista">${falta.map((f) => linha(esc(f.nome), esc(f.uso), `<button data-a="novo" data-p="${esc(f.nome)}">Cadastrar</button>`)).join('')}</ul>` : ''}
    <p><button data-a="novo" data-p="">Outro vencimento</button></p><p class="apoio">São itens de controle da sua empresa matriz. O app avisa antes de vencer.</p>`;
  },
  versoes: () => `<p>Banco com ${d.espaco.banco_mb} MB. ${plural(d.espaco.arquivos, 'arquivo', 'arquivos')}, ${d.espaco.arquivos_mb} MB.</p>
    <ul class="lista">${d.versoes.map((v) => linha(esc(v.funcao), `Versão ${esc(v.versao)}, de ${data(v.data)}`, `<small>uso em ${v.uso ? ddmm(v.uso) : 'nunca'}</small>`)).join('')}</ul>`,
};

function pintar(alvo) {
  const ruins = P.sinais(d).length;
  alvo.innerHTML = `<h1>Plataforma</h1><div class="fichas" role="group" aria-label="Parte">${Object.entries(P.PARTES).map(([k, n]) => `<button data-a="parte" data-p="${k}" aria-pressed="${k === parte}">${n}</button>`).join('')}</div>
    <p class="apoio">${ruins ? '' : 'Nenhuma rotina parada e nada vencendo em 30 dias.'}</p><div id="corpo-plat">${corpo[parte]()}</div>`;
}

const buscar = async () => { [d, ia] = await Promise.all([ler('fn_plataforma_painel'), ler('fn_ia_saude_painel')]); };

export async function telaPlataforma(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1>Plataforma</h1>${espera('Lendo')}`;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Plataforma</h1>${falha('a plataforma', e)}`; }
}

// Janela com um formulário: só fecha quando o banco aceita.
function formulario(titulo, campos, botao, enviar, alvo) {
  const j = $('#janela');
  j.onclose = null;
  if (j.open) j.close();
  j.innerHTML = `<h2 id="j-t">${titulo}</h2><form id="f-plat">${campos}<p id="erro-plat" role="alert"></p><div class="pe"><button class="principal" id="b-plat">${botao}</button><button type="button" id="b-fecha">Cancelar</button></div></form>`;
  $('#b-fecha', j).addEventListener('click', () => j.close());
  $('#f-plat', j).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = $('#b-plat', j);
    if (b.disabled) return;
    b.disabled = true;
    let nota;
    try { nota = await enviar(j); } catch (e) { $('#erro-plat', j).textContent = e.message; b.disabled = false; return; }
    j.close();
    await depois(alvo, nota);
  });
  j.showModal();
}
async function depois(alvo, nota) {
  try { await buscar(); if (location.hash === '#plataforma') pintar(alvo); avisar(nota); } catch { avisar(`${nota} Atualize para ver.`); }
}

function limite(p, alvo) {
  formulario(`Limite de ${esc(PROVEDOR[p.provedor] || p.provedor)}`, `<p>O aviso sai no WhatsApp em 80% e 95%. O limite não corta o uso.</p>
    <label class="campo" for="p-lim">Valor por mês, em US$</label><input id="p-lim" inputmode="decimal" placeholder="Vazio: sem limite" value="${p.limite_mensal_usd ? Number(p.limite_mensal_usd) : ''}">`, 'Salvar', async (j) => {
    const v = P.lerLimite($('#p-lim', j).value);
    if (v === undefined) throw new Error('Use um valor maior que zero, como 10 ou 7,50.');
    await gravar('fn_ia_limite_definir', { p_provedor: p.provedor, p_limite_usd: v });
    return v ? `Limite de ${dolar(v)} salvo.` : 'Ficou sem limite.';
  }, alvo);
}

function vencimento(v, nome, alvo) {
  formulario(v ? 'Mudar data' : 'Cadastrar vencimento', `${v ? `<p>${esc(v.titulo)}</p>` : `<label class="campo" for="p-nome">Nome</label><input id="p-nome" maxlength="120" required value="${esc(nome)}">`}
    <label class="campo" for="p-data">Vence em</label><input id="p-data" type="date" required min="${d.hoje}" value="${v?.vence ?? ''}">`, 'Salvar', async (j) => {
    await gravar('fn_plataforma_vencimento_salvar', { p_item: v?.id ?? null, p_titulo: v ? null : $('#p-nome', j).value.trim(), p_vence: $('#p-data', j).value });
    return v ? 'Data mudada, com o aviso junto.' : 'Vencimento cadastrado.';
  }, alvo);
}

export async function acaoPlataforma(alvo, el) {
  if (!d) return;
  const { a, p } = el.dataset;
  const v = d.vencimentos.find((x) => x.id === p);
  if (a === 'parte') { parte = p; pintar(alvo); }
  else if (a === 'limite') limite(ia.find((x) => x.provedor === p), alvo);
  else if (a === 'vencimento') vencimento(v, '', alvo);
  else if (a === 'novo') vencimento(null, p, alvo);
  else if (a === 'acertar') {
    if (el.disabled) return;
    el.disabled = true;
    try { await gravar('fn_plataforma_vencimento_salvar', { p_item: v.id, p_titulo: null, p_vence: v.vence }); } catch (e) { avisar(e.message); el.disabled = false; return; }
    await depois(alvo, `Aviso acertado para ${data(v.vence)}.`);
  } else if (a === 'levar-ia') copiar(`Assunto do console Raiz Gestão: falhas de IA em 30 dias.\n${d.falhas.map((f) => `- ${f.origem}, ${f.modelo}: ${P.nomeErro(f)}, ${f.vezes}x, última em ${f.ultima}`).join('\n')}\n\nFonte: ia_chamadas_tentativas. Investigue a causa, só lendo, e me proponha o que fazer.`);
  else if (a === 'levar-fonte') {
    const f = d.fontes.find((x) => x.fonte === p);
    copiar(`Assunto do console Raiz Gestão: fonte ${f.fonte}.\nRodadas seguidas com falha: ${f.seguidas}, desde ${f.desde}. Última resposta boa: ${f.ultimo_ok || 'nenhuma em 30 dias'}.${f.erro ? `\nErro: ${f.erro}` : ''}\n\nFonte: indicador_captura_execucoes. Veja se o problema é da fonte ou nosso, só lendo, e me proponha o que fazer.`);
  } else if (a === 'levar-rotina') {
    const r = d.rotinas.find((x) => x.codigo === p);
    copiar(`Assunto do console Raiz Gestão: rotina ${r.codigo}.\nResultado: ${P.RESULTADOS[r.resultado][1]}. Última: ${r.ultima}. Falhas em 30 dias: ${r.falhas_30d}. Itens com erro: ${r.itens}.${r.erro ? `\nErro: ${r.erro}` : ''}\n\nFontes: cron.job_run_details e indicador_captura_execucoes. Investigue a causa, só lendo, e me proponha o que fazer.`);
  }
}
