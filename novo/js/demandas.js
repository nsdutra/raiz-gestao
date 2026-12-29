// VERSÃO: v1.0.0 (29/12/2026)
// Regras da aba Demandas. Módulo puro, com testes.
import { chaveDe } from './pessoas.js';

export const TIPOS = { produto: 'Evolução', suporte: 'Erro', servico: 'Serviço' };
export const SEVERIDADES = { critica: 'Crítica', alta: 'Alta', sugestao: 'Sugestão' };
export const SITUACOES = { abertas: 'Abertas', atrasada: 'Atrasadas', em_testes: 'Em testes', acompanhar: 'Com data', sem_prazo: 'Sem data', encerradas: 'Encerradas' };
export const ORIGENS = { todas: 'Todas', cliente: 'Do cliente', sobre: 'Sobre cliente', raiz: 'Internas' };

// Só estas entradas são uma pessoa pedindo; nelas vale a pena descobrir quem foi.
const PEDIDO = new Set(['manual', 'bot', 'app']);
export const precisaAutor = (d, empresas) => PEDIDO.has(d.origem) && !empresas.get(d.cliente_id)?.matriz;

// De onde veio, em três grupos. "cliente": a pessoa pediu ou mandou o documento. "sobre": é de um cliente, mas quem abriu foi a Raiz
// ou o próprio sistema. "raiz": interno, e também o que nasceu em empresa de teste.
export function classificar(d, { empresas, documentos = new Map(), autores = new Map() }) {
  const nome = documentos.get(d.id) || d.cliente_nome;
  const e = [...empresas.values()].find((x) => x.nome === nome) ?? empresas.get(d.cliente_id);
  if (e?.matriz) return { grupo: 'raiz', empresa: '', como: '' };
  if (e?.teste) return { grupo: 'raiz', empresa: nome, como: 'Empresa de teste' };
  if (d.origem === 'automacao') return { grupo: 'cliente', empresa: nome, como: 'Documento da empresa que a leitura não entendeu' };
  if (d.origem === 'documento') return { grupo: 'sobre', empresa: nome, como: 'Cadastro inicial, aberto pelo sistema' };
  if (PEDIDO.has(d.origem)) {
    const a = autores.get(d.id);
    if (!a?.equipe) return { grupo: 'cliente', empresa: nome, como: `Pedido ${a?.nome ? `de ${a.nome} ` : ''}${d.origem === 'bot' ? 'pelo robô' : 'pelo app'}` };
  }
  return { grupo: 'sobre', empresa: nome, como: 'Aberto pela Raiz' };
}

// Quem abriu, lido da história da demanda. Equipe Raiz é quem tem perfil da plataforma naquela empresa, ou você com outro login.
export function autorDe(linhaDoTempo, empresa, pessoas, meusNomes = []) {
  const nome = linhaDoTempo.filter((x) => x.acao === 'criar').at(-1)?.pessoa;
  if (!nome) return null;
  const p = pessoas.find((x) => x.nome_empresa === empresa && chaveDe(x.nome) === chaveDe(nome));
  const eu = meusNomes.some((x) => chaveDe(x) === chaveDe(nome));
  return { nome, equipe: eu || ['master', 'master_plataforma'].includes(p?.perfil) };
}

const PESO = { cliente: 0, sobre: 1, raiz: 2 };
// Cliente sempre antes; dentro do grupo, o mais recente. Em chamados, o prazo vencido vem na frente.
export const ordenar = (l, prazoNaFrente = false) => [...l].sort((a, b) => PESO[a.de.grupo] - PESO[b.de.grupo] || (prazoNaFrente && Number(Boolean(b.estourado)) - Number(Boolean(a.estourado))) || String(b.atualizado_em ?? b.criado_em).localeCompare(String(a.atualizado_em ?? a.criado_em)));

export function passa(d, f) {
  if (f.origem !== 'todas' && d.de.grupo !== f.origem) return false;
  if (f.tipo && d.subtipo !== f.tipo) return false;
  if (f.situacao === 'atrasada' && d.situacao !== 'atrasada') return false;
  if (f.situacao === 'em_testes' && d.situacao !== 'em_testes') return false;
  if (f.situacao === 'sem_prazo' && d.situacao !== 'sem_prazo') return false;
  if (f.situacao === 'acompanhar' && !['acompanhamento', 'vencendo'].includes(d.situacao)) return false;
  const t = chaveDe(f.busca);
  return !t || [d.titulo, d.descricao, d.de.empresa, d.id].some((x) => chaveDe(x).includes(t));
}

export const contar = (l) => ({ todas: l.length, cliente: l.filter((d) => d.de.grupo === 'cliente').length, sobre: l.filter((d) => d.de.grupo === 'sobre').length, raiz: l.filter((d) => d.de.grupo === 'raiz').length });

// Prazo de resposta combinado, na linguagem de quem lê.
export function prazo(t, agora) {
  if (!t.sla_resolucao_ate) return { texto: 'Sem prazo', tom: '' };
  const h = (new Date(t.sla_resolucao_ate) - agora) / 36e5;
  const n = Math.abs(h) < 48 ? [Math.max(1, Math.round(Math.abs(h))), 'hora', 'horas'] : [Math.round(Math.abs(h) / 24), 'dia', 'dias'];
  const q = `${n[0]} ${n[0] === 1 ? n[1] : n[2]}`;
  return h < 0 ? { texto: `Prazo venceu há ${q}`, tom: 'agora' } : { texto: `Vence em ${q}`, tom: h < 8 ? 'atencao' : '' };
}

const FEITOS = { criar: 'Abriu', nota: 'Anotou', editar: 'Mudou', entregar: 'Entregou para teste', encerrar: 'Encerrou', reabrir: 'Reabriu', resposta: 'Respondeu', comentario: 'Comentou', teste_aprovar: 'Aprovou um teste', teste_reprovar: 'Reprovou um teste', teste_cancelar: 'Cancelou um teste', documento: 'Juntou documento', voz: 'Mandou áudio' };
export const evento = (x) => ({ quando: x.quando, quem: x.pessoa || 'Sistema', fez: FEITOS[x.acao] || 'Registrou', texto: x.depois?.nota || x.depois?.texto || x.motivo || (x.acao === 'teste_reprovar' || x.acao === 'teste_cancelar' ? x.depois?.teste : '') || '' });

// Texto longo de demanda vem com quebras e datas entre colchetes: vira parágrafos.
export const paragrafos = (t) => String(t || '').split(/\n+|(?=\[\d{2}\/\d{2}\/\d{4}\])/).map((x) => x.trim()).filter(Boolean);
