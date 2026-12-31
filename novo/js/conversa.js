// VERSÃO: v1.3.0 (31/12/2026)
// Traduz cada registro em uma frase que se entende. Módulo puro, com testes.
import { nomeDaTela } from './navegacao.js';
import { iaNaoSoube, perguntou } from './sessoes.js';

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
  let dita = null;
  for (const e of eventos) {
    const x = descrever(e);
    if (!x) continue;
    // A mesma frase acompanha todos os registros da mensagem: aparece uma vez.
    if (e.dados?.escreveu && x.pessoa) {
      if (dita?.texto === x.pessoa && new Date(e.quando) - dita.em < 180000) x.pessoa = null; else dita = { texto: x.pessoa, em: new Date(e.quando) };
    }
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

// O que as pessoas perguntaram à Raiz IA e ao robô, e o que ficou sem resposta.
const JANELA_MS = 30 * 60000; // perguntar de novo dentro desse tempo diz que a resposta não serviu
const ms = (d) => new Date(d).getTime();

const palavras = (t) => new Set(String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2));
export function parecidas(a, b) {
  const x = palavras(a), y = palavras(b);
  if (!x.size || !y.size) return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const juntas = [...x].filter((w) => y.has(w)).length;
  return juntas / (x.size + y.size - juntas) >= 0.6;
}

const ABRIU = {
  despesa: 'lançar despesa', receita: 'lançar receita', ocorrencia: 'nova ocorrência', dar_baixa: 'dar baixa', cobrar: 'cobrar', recibo: 'recibo', relatorio: 'relatórios',
  pendencias: 'pendências', buscar_contrato: 'buscar contrato', comprovante: 'enviar documento', cofre_upload: 'enviar documento', extrato: 'importar extrato',
  fatura_cartao: 'importar fatura', pergunta: 'busca', compromisso: 'agendar', agenda: 'agenda', calendario: 'importar calendário',
};

// O app guarda o que a IA entendeu e as respostas que ela sugeriu, não um texto corrido.
export function respostaDaIa(e) {
  const d = e.dados || {};
  if (d.falhou) return 'Deu erro ao ler a pergunta.';
  if (d.sugeriu?.length) return `Sugeriu ${d.sugeriu.map((t) => `“${t}”`).join(', ')}.`;
  if (iaNaoSoube(e)) return String(e.detalhe || '').includes('bloqueado') ? 'Não respondeu: o uso da IA estava bloqueado.' : 'Não entendeu.';
  return `Entendeu como ${d.intencoes.map((i) => ABRIU[i] || nomeDaTela(i).toLowerCase()).join(' e ')}.`;
}

// Cada pergunta com a resposta e, quando faltou, o motivo.
export function perguntasDe(eventos) {
  const l = [];
  for (const e of eventos) {
    const texto = e.dados?.escreveu;
    if (perguntou(e)) l.push({ texto, quando: e.quando, canal: 'app', resposta: respostaDaIa(e), motivo: iaNaoSoube(e) ? 'A Raiz IA não respondeu' : null });
    else if (e.origem === 'bot' && String(e.detalhe || '').includes('nao_identificado')) l.push({ texto: texto || null, quando: e.quando, canal: 'robô', resposta: 'Não entendeu.', motivo: 'O robô não entendeu' });
    else if (e.item === 'ajuda.atalho' && e.dados?.via === 'nao_ajudou') {
      const ultima = l.findLast((p) => p.canal === 'app' && ms(e.quando) - ms(p.quando) < JANELA_MS);
      if (ultima) ultima.motivo ??= 'Disse que a resposta não ajudou';
      else l.push({ texto: e.dados.titulo || nomeDaTela(e.dados.tela), quando: e.quando, canal: 'app', resposta: 'Leu a explicação do app.', motivo: 'Disse que a explicação não ajudou' });
    }
  }
  return l;
}

// A mesma pergunta feita de novo pouco depois.
export function repetidas(perguntas) {
  const grupos = [];
  for (const p of perguntas.filter((x) => x.texto)) {
    const g = grupos.find((x) => parecidas(x.texto, p.texto) && ms(p.quando) - ms(x.fim) <= JANELA_MS);
    if (g) { g.vezes += 1; g.fim = p.quando; g.itens.push(p); } else grupos.push({ texto: p.texto, vezes: 1, fim: p.quando, itens: [p] });
  }
  return grupos.filter((g) => g.vezes > 1);
}

// eventos: todos os do período. pessoas: Map de cadastro para { nome, chave, empresa }. A mesma pessoa pode perguntar em duas empresas.
export function semResposta(eventos, pessoas) {
  const daPessoa = new Map();
  for (const e of [...eventos].sort((a, b) => ms(a.quando) - ms(b.quando))) {
    const p = pessoas.get(e.pessoa_id);
    if (p) daPessoa.set(p.chave, [...(daPessoa.get(p.chave) || []), { ...e, pessoa: p }]);
  }
  const casos = [];
  for (const l of daPessoa.values()) {
    const dono = new Map(l.map((e) => [e.quando, e.pessoa]));
    const ps = perguntasDe(l);
    for (const g of repetidas(ps)) for (const p of g.itens) p.motivo ??= `Perguntou ${g.vezes} vezes seguidas`;
    casos.push(...ps.filter((p) => p.motivo).map((p) => ({ ...p, pessoa: dono.get(p.quando) })));
  }
  const grupos = [];
  for (const c of casos.sort((a, b) => ms(b.quando) - ms(a.quando))) {
    const g = grupos.find((x) => (c.texto && x.texto ? parecidas(x.texto, c.texto) : !c.texto && !x.texto));
    if (g) g.casos.push(c); else grupos.push({ texto: c.texto, casos: [c] });
  }
  return grupos.sort((a, b) => Boolean(b.texto) - Boolean(a.texto) || b.casos.length - a.casos.length);
}
