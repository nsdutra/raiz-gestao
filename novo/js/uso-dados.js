// VERSÃO: v1.4.0 (28/12/2026)
// Busca o uso no banco e entrega sessões prontas. Guarda em memória até atualizar.
import { ler } from './banco.js';
import { montarSessoes, semanas, diaLocal } from './sessoes.js';
import { maisAbertas } from './navegacao.js';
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
  const pessoas = linhas.map((l) => {
    const p = { id: l.pessoa_id, nome: l.pessoa_nome, empresa: l.nome_empresa, cliente: l.cliente_id, chave: chaveDe(l.pessoa_nome), dias: l.dias_ativos };
    return { ...p, motivo: motivoFora(p, meus), conta: contaPessoa(p, meus, ajustes) };
  });
  const ativas = pessoas.filter((p) => p.conta && p.dias > 0);
  const eventos = ativas.length ? await ler('fn_atividade_detalhe', { p_pessoas: ativas.map((p) => p.id), ...periodo }) : [];
  const porId = new Map(ativas.map((p) => [p.id, []]));
  for (const e of eventos) porId.get(e.pessoa_id)?.push(e);
  const sessoes = ativas.flatMap((p) => montarSessoes(porId.get(p.id), p)).sort((x, y) => new Date(y.inicio) - new Date(x.inicio));
  const vistos = new Set();
  for (const s of sessoes) { s.ultima = !vistos.has(s.pessoa.chave); vistos.add(s.pessoa.chave); }
  return { hoje, semanas: sems, pessoas, sessoes, lidoEm: new Date() };
}
