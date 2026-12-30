// VERSÃO: v1.0.0 (29/12/2026)
// Vendas: pagamentos de licença, movimento do site e ofertas. Módulo puro, com testes.
export const PARTES = { pagamentos: 'Pagamentos', site: 'Site', ofertas: 'Ofertas' };
const PAGINAS = { site: 'Página principal', amigos: 'Amigos', familia: 'Família', premium: 'Premium' };
export const nomePagina = (c) => PAGINAS[c] || c.charAt(0).toUpperCase() + c.slice(1);
export const reais = (v) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// "1.234,56", "1234.56" e "1234" são lidos como a pessoa escreveu. Devolve undefined quando não é valor.
export function lerReais(t) {
  const x = String(t).trim();
  const limpo = x.includes(',') ? x.replaceAll('.', '').replace(',', '.') : /^[1-9]\d{0,2}(\.\d{3})+$/.test(x) ? x.replaceAll('.', '') : x;
  return /^\d+(\.\d{1,2})?$/.test(limpo) && Number(limpo) > 0 ? Number(limpo) : undefined;
}

export const situacao = (p) => (p.status !== 'informado' ? ['neutro', 'Cobrança aberta'] : p.liberado_em ? ['atencao', 'Já liberado'] : ['agora', 'Esperando você']);
// Só o que o cliente disse que pagou pede decisão. Cobrança aberta sem aviso é só acompanhamento.
export const aDecidir = (l) => l.filter((p) => p.status === 'informado');
export function sinais(pendentes) {
  const l = aDecidir(pendentes);
  return l.length ? [{ id: 'pagamento', nivel: 'agora', titulo: 'Pagamento para conferir', texto: 'O cliente informou que pagou a licença. Confirmar ou recusar em Vendas.', linhas: l.map((p) => [p.cliente_nome, `${reais(p.valor)}, código ${p.txid || 'sem código'}`]) }] : [];
}

export function totais(site) {
  const s = (c) => site.reduce((t, p) => t + p[c], 0);
  return { visitas: s('visitas'), antes: s('antes'), cliques: s('cliques'), comecaram: s('comecaram'), concluiram: s('concluiram'), erros: s('erros') };
}
export const comparar = (agora, antes) => (agora === antes ? 'igual aos 30 dias anteriores' : `${agora > antes ? 'mais' : 'menos'} que nos 30 dias anteriores (${antes})`);
export const etapasRobo = (f) => (f?.funil ?? []).filter((e) => e.grupo === 'funil' || e.numeros > 0);

export function porPagina(ofertas) {
  const m = new Map();
  for (const o of ofertas) m.set(o.origem, [...(m.get(o.origem) || []), o]);
  return [...m];
}
export const preco = (o) => o.precos.map((p) => `${reais(p.valor)}${p.meses === 1 ? ' por mês' : ` por ${p.meses} meses`}${p.de > p.valor ? `, de ${reais(p.de)}` : ''}`).join('; ') || 'Sem preço';

const CAMPOS = { titulo: 'Título', subtitulo: 'Frase', botao: 'Botão', selo: 'Selo' };
// Devolve só o que mudou, para gravar.
export function mudancas(o, novo) {
  const m = {};
  for (const c of Object.keys(CAMPOS)) if ((novo[c] ?? '').trim() !== (o[c] ?? '')) m[c] = novo[c].trim();
  if (novo.publicada !== o.publicada) m.publicada = novo.publicada;
  return m;
}
export const descrever = (o, m) => Object.entries(m).map(([c, v]) => (c === 'publicada' ? (v ? 'Volta para o site.' : 'Sai do site na hora.') : `${CAMPOS[c]}: “${o[c] ?? ''}” → “${v}”`));
