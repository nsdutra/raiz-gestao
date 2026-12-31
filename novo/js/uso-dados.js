// VERSÃO: v1.6.0 (31/12/2026)
// Busca o uso no banco e entrega sessões prontas. Guarda em memória até atualizar.
import { ler } from './banco.js';
import { montarSessoes, semanas, diaLocal } from './sessoes.js';
import { maisAbertas } from './navegacao.js';
import { semResposta } from './conversa.js';
import { chaveDe, contaPessoa, meusCadastros, motivoFora } from './pessoas.js';

export const N_SEMANAS = 6;
const CHAVE = 'raiz-gestao.quem-conta';

export function lerAjustes() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}
export function gravarAjustes(a) {
  try { localStorage.setItem(CHAVE, JSON.stringify(a)); } catch { /* sem armazenamento: vale só agora */ }
}

let guardado = null;
const navegacao = new Map();
export const esquecer = () => { guardado = null; navegacao.clear(); };

export function carregarUso(eu) {
  guardado ??= buscar(eu).catch((e) => { guardado = null; throw e; });
  return guardado;
}

// Telas e explicações abertas no app, somadas entre os alvos. O banco devolve até 12 por leitura.
export function carregarNavegacao(inicio, fim, alvos) {
  const k = JSON.stringify([inicio, fim, alvos]);
  if (!navegacao.has(k)) {
    const pedir = (p_categoria) => Promise.all(alvos.map((x) => ler('fn_funcoes_mais_usadas_app', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: x.cliente, p_pessoa_id: x.pessoa, p_categoria })))
      .then((l) => maisAbertas(l.flat()).slice(0, 12));
    navegacao.set(k, Promise.all([pedir('navegacao'), pedir('ajuda')]).catch((e) => { navegacao.delete(k); throw e; }));
  }
  return navegacao.get(k);
}

async function buscar(eu) {
  const hoje = diaLocal(new Date());
  const sems = semanas(hoje, N_SEMANAS);
  const periodo = { p_data_inicio: sems[0].inicio, p_data_fim: hoje };
  const linhas = await ler('fn_adocao_pessoas', { ...periodo, p_cliente_id: null, p_pessoa_id: null });
  const meus = meusCadastros(eu.cadastros);
  const ajustes = lerAjustes();
  // Os seus cadastros se reconhecem pelo login: o nome pode mudar de uma empresa para outra.
  const meuNome = eu.cadastros.map((c) => c.nome || '').sort((a, b) => b.length - a.length)[0];
  const pessoas = linhas.map((l) => {
    const p = { id: l.pessoa_id, nome: l.pessoa_nome, empresa: l.nome_empresa, cliente: l.cliente_id, chave: chaveDe(l.pessoa_nome), dias: l.dias_ativos };
    const regra = { motivo: motivoFora(p, meus), conta: contaPessoa(p, meus, ajustes) };
    return meus.ids.has(p.id) ? { ...p, ...regra, chave: 'eu', nome: meuNome || p.nome } : { ...p, ...regra };
  });
  const ativas = pessoas.filter((p) => p.conta && p.dias > 0);
  return { hoje, semanas: sems, pessoas, sessoes: await sessoesDe(ativas, periodo), periodo, avulsas: new Map(), lidoEm: new Date() };
}

// Perguntas de todos, inclusive de quem fica fora da conta: o que ninguém respondeu é sobre o app, não sobre a pessoa.
export function carregarPerguntas(dados) {
  dados.perguntas ??= (async () => {
    const com = dados.pessoas.filter((p) => p.dias > 0);
    const eventos = com.length ? await ler('fn_atividade_detalhe', { p_pessoas: com.map((p) => p.id), ...dados.periodo }) : [];
    return { eventos, pessoas: new Map(com.map((p) => [p.id, p])) };
  })().catch((e) => { dados.perguntas = null; throw e; });
  return dados.perguntas;
}
export const perguntasNoFiltro = ({ eventos, pessoas }, passa, inicio, fim) => semResposta(
  eventos.filter((e) => { const p = pessoas.get(e.pessoa_id); return p && passa(p) && diaLocal(e.quando) >= inicio && diaLocal(e.quando) <= fim; }), pessoas);

async function sessoesDe(cadastros, periodo) {
  const eventos = cadastros.length ? await ler('fn_atividade_detalhe', { p_pessoas: cadastros.map((p) => p.id), ...periodo }) : [];
  const porId = new Map(cadastros.map((p) => [p.id, []]));
  for (const e of eventos) porId.get(e.pessoa_id)?.push(e);
  const sessoes = cadastros.flatMap((p) => montarSessoes(porId.get(p.id), p)).sort((x, y) => new Date(y.inicio) - new Date(x.inicio));
  const vistos = new Set();
  for (const s of sessoes) { s.ultima = !vistos.has(s.pessoa.chave); vistos.add(s.pessoa.chave); }
  return sessoes;
}

// Quem fica fora da conta só é lido quando você o escolhe, e não entra nos números gerais.
export async function carregarAvulsa(dados, chave) {
  const fora = dados.pessoas.filter((p) => p.chave === chave && !p.conta && p.dias > 0);
  dados.avulsas.set(chave, await sessoesDe(fora, dados.periodo));
}
