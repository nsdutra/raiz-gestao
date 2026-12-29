// VERSÃO: v1.0.0 (29/12/2026)
// Regras de alertas e conciliação. Módulo puro, com testes.
export const GRAVIDADES = { critico: 'Crítico', atencao: 'Atenção', informativo: 'Informativo' };
export const MODOS = { automatico: 'Automática', sugerir: 'Sugere', desligada: 'Desligada' };
export const PARTES = { alertas: 'Alertas', conciliacao: 'Conciliação', historico: 'Histórico' };

const sem = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const contem = (r, busca) => !busca.trim() || sem(`${r.nome} ${r.texto ?? ''} ${r.codigo}`).includes(sem(busca.trim()));

// Grupos na ordem em que o motor decide; dicionário e fixas vão para o fim.
const GRUPOS = [
  ['Baixas e vínculos', (r) => r.modos.length && r.acao !== 'sugerir_categoria' && r.acao !== 'classificar_encargo'],
  ['Sugestão de categoria', (r) => r.modos.length && r.acao === 'sugerir_categoria' && !r.nome.startsWith('Dicionário')],
  ['Encargos do boleto', (r) => r.acao === 'classificar_encargo'],
  ['Dicionário do cartão', (r) => r.modos.length && r.nome.startsWith('Dicionário')],
  ['Fixas no sistema', (r) => !r.modos.length],
];
export const nomeCurto = (r) => r.nome.replace(/^Dicionário · /, '');
export const porGrupo = (regras) => GRUPOS.map(([nome, serve]) => [nome, regras.filter(serve)]).filter(([, l]) => l.length);
export function porTema(alertas) {
  const m = new Map();
  for (const a of alertas) m.set(a.tema, [...(m.get(a.tema) || []), a]);
  return [...m];
}

// Rascunho: chave "grupo|codigo" → só os campos que mudaram.
export function mudar(rascunho, grupo, regra, campo, valor) {
  const k = `${grupo}|${regra.codigo}`;
  const x = { ...rascunho.get(k), [campo]: valor };
  if (x[campo] === regra[campo]) delete x[campo];
  if (Object.keys(x).length) rascunho.set(k, x); else rascunho.delete(k);
}
export const valor = (rascunho, grupo, regra, campo) => rascunho.get(`${grupo}|${regra.codigo}`)?.[campo] ?? regra[campo];

const TEXTO = {
  ligado: (v) => (v ? 'Ligado' : 'Desligado'), gravidade: (v) => GRAVIDADES[v] || v, modo: (v) => MODOS[v] || v,
  dias: (v) => (v === null || v === undefined ? 'sem dias' : `${v} ${v === 1 ? 'dia' : 'dias'} antes`),
};
export const diferencas = (antes, depois) => Object.keys(depois).filter((c) => TEXTO[c] && depois[c] !== antes[c]).map((c) => `${TEXTO[c](antes[c])} → ${TEXTO[c](depois[c])}`);

// O que a mudança provoca, em uma frase.
export function efeito(grupo, regra, novo) {
  if (grupo === 'alerta') {
    if (novo.ligado === false) return regra.saiu ? `Some do app e do resumo do robô. Saiu ${regra.saiu} ${regra.saiu === 1 ? 'vez' : 'vezes'} em 30 dias.` : 'Some do app e do resumo do robô.';
    if (novo.ligado === true) return 'Volta a aparecer nas empresas que usam o tema.';
    return novo.gravidade ? 'Muda a etiqueta e a ordem na lista. Vencidos seguem críticos onde já eram.' : 'Muda quando o aviso começa.';
  }
  const fim = ' O que já foi conciliado não muda.';
  if (novo.modo === 'automatico') return `Passa a conciliar sem perguntar.${fim}`;
  return (novo.modo === 'sugerir' ? 'Passa a pedir confirmação.' : 'Deixa de agir.') + fim;
}

export const diasValidos = (t) => (/^\d{1,3}$/.test(String(t).trim()) ? Number(t) : null);
