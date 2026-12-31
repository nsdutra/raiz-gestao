// VERSÃO: v1.2.0 (31/12/2026)
// Traduz cada registro em uma frase que se entende. Módulo puro, com testes.
export const OCULTAS = new Set(['empresa_fixada', 'empresa_principal', 'pendencia_guardada', 'calendario_pedido']);
const DO_SISTEMA = new Set(['comercial.aviso_cadastro', 'documentos.resumo']);
export const JA_ENTREGOU = /^(agenda_navegar|pos_|nps_|novidade_pos|cobrar_pos)/;
const reais = (v) => `R$ ${Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const limpo = (t) => String(t).replace(/[*_]/g, '').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}(]+/u, '').trim();
const OPCAO = /^\S*?\uFE0F?\u20E3\s*/u;

// Mensagem do robô separada em pergunta e opções.
export function lerRobo(texto) {
  const linhas = String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const opcoes = linhas.filter((l) => OPCAO.test(l)).map((l) => limpo(l.replace(OPCAO, '')).split(' — ')[0]).filter(Boolean);
  const fala = linhas.filter((l) => !OPCAO.test(l) && !/^responda com o n[úu]mero/i.test(l)).map(limpo).filter(Boolean);
  return { fala, opcoes };
}

function alvo(d) {
  return [d.locatario, d.bem, d.nome, d.arquivo, d.competencia, d.valor != null ? reais(d.valor) : null].filter(Boolean).join(', ');
}

// Devolve { quem, texto, opcoes } ou null quando o registro é interno.
export function descrever(e) {
  const d = e.dados || {};
  const partes = String(e.detalhe || '').split(' · ');
  if (e.origem === 'app_login') return { quem: 'App', texto: 'Entrou' };
  if (e.origem === 'comunicacao' || e.origem === 'app_nav' || DO_SISTEMA.has(e.item)) return null;
  if (e.item === 'bot.abrir_whatsapp') return { quem: 'App', texto: 'Abriu o robô pelo app' };
  if (d.oculto) return { quem: e.origem === 'bot' ? 'Robô' : 'App', texto: `${e.item}: conteúdo de saúde, não exibido` };
  if (e.origem !== 'bot') {
    const a = alvo(d);
    return { quem: 'App', texto: a ? `${e.item}: ${a}` : e.item };
  }
  if (OCULTAS.has(e.etapa)) return null;
  const pessoa = d.escreveu ? `Escreveu: “${d.escreveu}”` : d.termo ? `Buscou “${d.termo}”` : null;
  if (e.etapa === 'rotina_casa_pagamento' && d.n) return { quem: 'Robô', texto: `Deu baixa em ${d.n} ${d.n === 1 ? 'diária' : 'diárias'}, ${reais(d.soma)}` };
  if (e.etapa === 'rotina_casa_resumo') return { quem: 'Robô', texto: d.a_pagar != null ? `Mostrou as diárias, com ${reais(d.a_pagar)} a pagar` : 'Mostrou as diárias' };
  if (e.robo) {
    const { fala, opcoes } = lerRobo(e.robo);
    if (e.etapa === 'menu_inicial') return { quem: 'Robô', pessoa, texto: 'Mostrou o menu principal', opcoes };
    if (e.etapa === 'agenda_navegar') return { quem: 'Robô', pessoa, texto: /^e agora/i.test(fala[0] || '') ? 'Mostrou a agenda' : `Mostrou a agenda: ${fala[0]}` };
    const texto = fala.join(' ') || e.item;
    return { quem: 'Robô', pessoa, texto: texto.length > 240 ? `${texto.slice(0, 237).trimEnd()}...` : texto, opcoes };
  }
  if (partes.includes('nao_identificado')) return { quem: 'Robô', pessoa, texto: 'Não entendeu a mensagem' };
  if (partes.includes('erro')) return { quem: 'Robô', pessoa, texto: `Deu erro em ${e.item}` };
  if (d.criticos != null) return { quem: 'Robô', texto: `Mostrou ${d.criticos} alertas críticos e mais ${d.demais || 0}` };
  if (d.acao === 'recibo_whatsapp') return { quem: 'Robô', texto: `Enviou o recibo: ${alvo(d)}` };
  if (d.etapa === 'bom_dia') return { quem: 'Robô', texto: 'Deu bom-dia' };
  if (d.sucesso) return { quem: 'Robô', pessoa, texto: limpo(d.sucesso) };
  if (d.ferramenta) return { quem: 'Robô', pessoa, texto: `Respondeu: ${e.item}` };
  if (d.termo) return { quem: 'Robô', pessoa, texto: 'Encontrou e mostrou a ficha' };
  const a = alvo(d);
  if (/^mensagem/.test(e.item)) return null;
  return { quem: 'Robô', pessoa, texto: a ? `${e.item}: ${a}` : `Concluiu: ${e.item}` };
}

// Passo a passo sem registros internos e sem repetição seguida.
export function conversa(eventos) {
  const saida = [];
  for (const e of eventos) {
    const x = descrever(e);
    if (!x) continue;
    const ultimo = saida.at(-1);
    // O robô grava o número da opção tocada junto da pergunta seguinte.
    const tocou = ultimo?.opcoes[Number(e.dados?.resposta) - 1];
    if (tocou && !x.pessoa) x.pessoa = `Escolheu “${tocou.split(' ←')[0].trim()}”`;
    if (ultimo && !x.pessoa && ultimo.quem === x.quem && ultimo.texto === x.texto) {
      // O app grava cada entrada duas vezes no mesmo instante.
      if (e.origem !== 'app_login' || new Date(e.quando) - new Date(ultimo.fim) > 60000) ultimo.vezes += 1;
      ultimo.fim = e.quando;
      continue;
    }
    saida.push({ ...x, opcoes: x.opcoes || [], quando: e.quando, fim: e.quando, vezes: 1, esperando: String(e.detalhe || '').includes('aguardando_resposta') && !JA_ENTREGOU.test(e.etapa || '') });
  }
  return saida;
}

// A pergunta do robô que ficou sem resposta, se foi assim que a sessão terminou.
export function ondeParou(eventos) {
  const ultimo = conversa(eventos).at(-1);
  if (!ultimo?.esperando) return null;
  return ultimo.texto.length > 120 ? `${ultimo.texto.slice(0, 117).trimEnd()}...` : ultimo.texto;
}
