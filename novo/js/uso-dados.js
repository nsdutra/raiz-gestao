// VERSÃO: v1.1.0 (27/12/2026)
// Busca o uso no banco e entrega sessões prontas. Guarda em memória até atualizar.
import { ler } from './banco.js';
import { montarSessoes, semanas, diaLocal } from './sessoes.js';
import { chaveDe, contaPessoa, meusCadastros, motivoFora } from './pessoas.js';

export const N_SEMANAS = 6;
const CHAVE = 'raiz-gestao.quem-conta';

export function lerAjustes() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}
export function gravarAjustes(a) {
  try { localStorage.setItem(CHAVE, JSON.stringify(a)); } catch { /* sem armazenamento: vale só agora */ }
}

async function emFila(lista, limite, fazer) {
  const saida = new Array(lista.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limite, lista.length) }, async () => {
    while (i < lista.length) { const k = i++; saida[k] = await fazer(lista[k]); }
  }));
  return saida;
}

let guardado = null;
export const esquecer = () => { guardado = null; };

export function carregarUso(eu) {
  guardado ??= buscar(eu).catch((e) => { guardado = null; throw e; });
  return guardado;
}

async function buscar(eu) {
  const hoje = diaLocal(new Date());
  const sems = semanas(hoje, N_SEMANAS);
  const periodo = { p_data_inicio: sems[0].inicio, p_data_fim: hoje };
  const linhas = await ler('fn_adocao_pessoas', { ...periodo, p_cliente_id: null, p_pessoa_id: null });
  const meus = meusCadastros(eu.cadastros);
  const ajustes = lerAjustes();
  const pessoas = linhas.map((l) => {
    const p = { id: l.pessoa_id, nome: l.pessoa_nome, empresa: l.nome_empresa, chave: chaveDe(l.pessoa_nome), dias: l.dias_ativos };
    return { ...p, motivo: motivoFora(p, meus), conta: contaPessoa(p, meus, ajustes) };
  });
  const ativas = pessoas.filter((p) => p.conta && p.dias > 0);
  const dias = (await emFila(ativas, 6, async (p) => {
    const d = await ler('fn_atividade_pessoa_dias', { p_pessoa_id: p.id, ...periodo });
    return d.map((x) => ({ p, dia: x.dia }));
  })).flat();
  const eventos = await emFila(dias, 6, async ({ p, dia }) => ({ p, l: await ler('fn_atividade_pessoa_dia', { p_pessoa_id: p.id, p_dia: dia }) }));
  const porPessoa = new Map();
  for (const { p, l } of eventos) porPessoa.set(p, [...(porPessoa.get(p) || []), ...l]);
  const sessoes = [...porPessoa].flatMap(([p, l]) => montarSessoes(l, p)).sort((a, b) => new Date(b.inicio) - new Date(a.inicio));
  return { hoje, semanas: sems, pessoas, sessoes, lidoEm: new Date() };
}
