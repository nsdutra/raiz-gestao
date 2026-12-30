// VERSÃO: v1.2.0 (29/12/2026)
// Regras de alertas e conciliação, e mensagens do app. Módulo puro, com testes.
export const GRAVIDADES = { critico: 'Crítico', atencao: 'Atenção', informativo: 'Informativo' };
export const MODOS = { automatico: 'Automática', sugerir: 'Sugere', desligada: 'Desligada' };
export const PARTES = { alertas: 'Alertas', conciliacao: 'Conciliação', mensagens: 'Mensagens', fiscal: 'Fiscal', historico: 'Histórico' };

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
  if (igual(x[campo], regra[campo])) delete x[campo];
  if (Object.keys(x).length) rascunho.set(k, x); else rascunho.delete(k);
}
export const valor = (rascunho, grupo, regra, campo) => rascunho.get(`${grupo}|${regra.codigo}`)?.[campo] ?? regra[campo];

// Mensagens do app. Os perfis da equipe Raiz não aparecem na tela e são preservados.
export const VEEM = { admin: 'Administrador', operador: 'Operador', consulta: 'Consulta' };
export const nomesPerfis = (v) => (v || []).filter((p) => VEEM[p]).map((p) => VEEM[p]).join(', ');
export function trocarPerfis(antes, marcados) {
  const fica = antes.filter((p) => !VEEM[p] || marcados.includes(p));
  return [...fica, ...marcados.filter((p) => !fica.includes(p))];
}
const QUANDO = {
  sem_imoveis: (v) => (v ? 'ainda sem cadastro' : 'já com cadastro'),
  tem_contrato_ou_item_controle: (v) => (v ? 'com contrato ou controle' : 'sem contrato nem controle'),
  tem_contrato: (v) => (v ? 'com contrato' : 'sem contrato'),
  tem_item_controle: (v) => (v ? 'com item de controle' : 'sem item de controle'),
  tem_ocorrencia_tratada: (v) => (v ? 'com ocorrência tratada' : 'nenhuma ocorrência tratada'),
  tem_recebimento: (v) => (v ? 'com recebimento' : 'nenhum recebimento'),
  dependencia_mensagem: () => 'depois das boas-vindas',
  dias_para_expirar_licenca: (n) => (n > 0 ? `${n} dias antes de a licença vencer` : n === 0 ? 'no dia em que a licença vence' : `${-n} ${n === -1 ? 'dia' : 'dias'} depois de vencer`),
  funcionalidade_proximo_limite: () => 'perto do limite do plano',
  contador_login: (n) => `a partir do ${n}º acesso`,
  ambiente_teste: () => 'só empresa de teste',
};
export function quando(m) {
  const por = new Map();
  for (const q of m.quando) {
    const t = QUANDO[q.tipo]?.(q.valor) ?? q.tipo.replaceAll('_', ' ');
    por.set(q.tipo, new Set([...(por.get(q.tipo) || []), t]));
  }
  return [...por.values()].map((s) => [...s].join(' ou ')).join(', ') || 'no primeiro uso';
}
// Devolve o que impede gravar o passo, ou vazio.
export function erroTexto(velho, titulo, texto) {
  if (!titulo.trim() || !texto.trim()) return 'Preencha título e texto.';
  if (/[<>]/.test(titulo + texto)) return 'Não use os sinais < e >.';
  const falta = `${velho.titulo} ${velho.texto}`.match(/\{[a-z_]+\}/g)?.find((m) => !`${titulo} ${texto}`.includes(m));
  return falta ? `Mantenha ${falta}: o app troca pelo dado da pessoa.` : '';
}

const TEXTO = {
  ligado: (v) => (v ? 'Ligado' : 'Desligado'), gravidade: (v) => GRAVIDADES[v] || v, modo: (v) => MODOS[v] || v,
  perfis: (v) => `Vê: ${nomesPerfis(v) || 'ninguém'}`,
  dias: (v) => (v === null || v === undefined ? 'sem dias' : `${v} ${v === 1 ? 'dia' : 'dias'} antes`),
};
const textos = (antes, depois) => depois.flatMap((t, i) => ['titulo', 'texto'].filter((c) => t[c] !== antes[i]?.[c]).map((c) => `${depois.length > 1 ? `Passo ${i + 1}: ` : ''}“${antes[i]?.[c] ?? ''}” → “${t[c]}”`));
export const diferencas = (antes, depois) => Object.keys(depois).filter((c) => !igual(depois[c], antes[c]))
  .flatMap((c) => (c === 'textos' ? textos(antes[c] || [], depois[c]) : TEXTO[c] ? [`${TEXTO[c](antes[c])} → ${TEXTO[c](depois[c])}`] : []));

// O que a mudança provoca, em uma frase.
export function efeito(grupo, regra, novo) {
  if (grupo === 'alerta') {
    if (novo.ligado === false) return regra.saiu ? `Some do app e do resumo do robô. Saiu ${regra.saiu} ${regra.saiu === 1 ? 'vez' : 'vezes'} em 30 dias.` : 'Some do app e do resumo do robô.';
    if (novo.ligado === true) return 'Volta a aparecer nas empresas que usam o tema.';
    return novo.gravidade ? 'Muda a etiqueta e a ordem na lista. Vencidos seguem críticos onde já eram.' : 'Muda quando o aviso começa.';
  }
  if (grupo === 'mensagem') {
    if (novo.ligado === false) return 'Para de aparecer no app.';
    if (novo.ligado === true) return 'Volta a aparecer para quem se encaixa.';
    return novo.textos ? 'Vale na próxima vez que o app mostrar.' : 'Muda quem vê daqui para a frente.';
  }
  const fim = ' O que já foi conciliado não muda.';
  if (novo.modo === 'automatico') return `Passa a conciliar sem perguntar.${fim}`;
  return (novo.modo === 'sugerir' ? 'Passa a pedir confirmação.' : 'Deixa de agir.') + fim;
}

export const diasValidos = (t) => (/^\d{1,3}$/.test(String(t).trim()) ? Number(t) : null);
