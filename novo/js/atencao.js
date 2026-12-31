// VERSÃO: v1.4.0 (31/12/2026)
// Junta os sinais do banco em poucos assuntos, do mais grave ao mais leve. Módulo puro.
export const NIVEIS = {
  agora: { nome: 'Agora', ordem: 0 },
  semana: { nome: 'Esta semana', ordem: 1 },
  acompanhar: { nome: 'Acompanhar', ordem: 2 },
};

// nível, título curto na tela, contexto que vai só no "Levar ao Claude"
const TIPOS = {
  comportamento_parado: ['agora', 'Função sem responder', 'Quem tentou usar recebeu erro.'],
  tela_sem_carregar: ['agora', 'Visão geral não carregou', 'O app abriu, mas os cards não apareceram em 20 segundos. Conta as últimas 48 horas.'],
  app_lento: ['agora', 'App lento ou com falhas', 'Falhas do servidor ou leituras acima de 10 segundos, 3 ou mais em 48 horas.'],
  licenca_vencida: ['agora', 'Licença vencida com acesso', 'A licença acabou, mas a empresa continua usando.'],
  inadimplencia: ['agora', 'Parcela vencida', 'Pagamento combinado que não foi confirmado.'],
  feedback_baixo: ['agora', 'Nota baixa', 'Nota 1 ou 2 nos últimos 30 dias.'],
  licenca_vencendo: ['semana', 'Licença vence em 7 dias', 'Decidir antes do vencimento.'],
  baixo_acesso: ['acompanhar', 'Sem abrir o app há 14 dias', 'Conta só o app, não o robô.'],
};

export const PROVEDOR = { anthropic: 'Anthropic', gemini: 'Gemini' };

export function montarAtencao({ sinais = [], ia: iaBruta = [], cotas = [], extras = [] }) {
  // O banco pode devolver número como texto; comparar texto erraria a ordem.
  const ia = iaBruta.map((p) => ({ ...p, limite_mensal_usd: Number(p.limite_mensal_usd || 0), gasto_mes_usd: Number(p.gasto_mes_usd || 0) }));
  const itens = [];
  const grupos = new Map();
  for (const s of sinais) grupos.set(s.tipo, [...(grupos.get(s.tipo) || []), s]);
  for (const [tipo, linhas] of grupos) {
    const t = TIPOS[tipo] || [linhas[0].tone === 'red' ? 'agora' : 'acompanhar', 'Sinal novo', `Tipo ${tipo}.`];
    itens.push({
      id: tipo, nivel: t[0], titulo: t[1], texto: t[2],
      linhas: linhas.map((l) => [l.titulo, l.subtitulo]),
    });
  }

  const comErro = ia.filter((p) => p.estado !== 'ok');
  if (comErro.length) {
    itens.push({
      id: 'ia_estado', nivel: 'agora', titulo: 'IA com problema', texto: 'O robô e a leitura de documentos dependem dela.',
      linhas: comErro.map((p) => [PROVEDOR[p.provedor] || p.provedor, p.motivo || p.estado]),
    });
  }
  const estourando = ia.filter((p) => p.limite_mensal_usd > 0 && p.gasto_mes_usd / p.limite_mensal_usd >= 0.8);
  if (estourando.length) {
    itens.push({
      id: 'ia_gasto', nivel: estourando.some((p) => p.gasto_mes_usd >= p.limite_mensal_usd) ? 'agora' : 'semana',
      titulo: 'IA perto do limite de gasto', texto: 'Passou de 80% do valor definido para o mês.',
      linhas: estourando.map((p) => [PROVEDOR[p.provedor] || p.provedor, `${Math.round((p.gasto_mes_usd / p.limite_mensal_usd) * 100)}% do limite`]),
    });
  }
  const semLimite = ia.filter((p) => !(p.limite_mensal_usd > 0));
  if (semLimite.length) {
    itens.push({
      id: 'ia_sem_limite', nivel: 'semana', titulo: 'IA sem limite de gasto',
      texto: 'Sem um valor definido, nenhum aviso de gasto dispara.',
      linhas: semLimite.map((p) => [PROVEDOR[p.provedor] || p.provedor, 'sem limite mensal']),
    });
  }

  for (const [situacao, nivel, titulo] of [
    ['limite_atingido', 'agora', 'Limite do plano atingido'],
    ['aviso', 'acompanhar', 'Limite do plano perto do fim'],
  ]) {
    const l = cotas.filter((c) => c.situacao === situacao);
    if (l.length) {
      itens.push({
        id: `cota_${situacao}`, nivel, titulo, texto: 'Uso da empresa comparado ao que o plano dela permite.',
        linhas: l.map((c) => [c.nome_empresa, `${c.cota_rotulo}: ${c.usado} de ${c.limite}`]),
      });
    }
  }
  itens.push(...extras);
  return itens.sort((a, b) => NIVEIS[a.nivel].ordem - NIVEIS[b.nivel].ordem || b.linhas.length - a.linhas.length);
}
