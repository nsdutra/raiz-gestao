// VERSÃO: v1.5.0 (31/12/2026)
// Regras de uso: transforma eventos soltos em sessões com resultado.
// Módulo puro (sem tela e sem banco), coberto por testes em /novo/testes.

export const INTERVALO_MIN = 30; // silêncio que encerra uma sessão
const FUSO = 'America/Sao_Paulo';

export const RESULTADOS = {
  concluiu: { nome: 'Concluiu', tom: 'ok' },
  outro: { nome: 'Resolveu por outro caminho', tom: 'ok' },
  parte: { nome: 'Concluiu em parte', tom: 'atencao' },
  parou: { nome: 'Parou no meio', tom: 'atencao' },
  erro: { nome: 'Deu erro', tom: 'agora' },
  nao_entendeu: { nome: 'Robô não entendeu', tom: 'agora' },
  conversou: { nome: 'Só conversou', tom: 'neutro' },
  olhou: { nome: 'Só olhou', tom: 'neutro' },
  entrou: { nome: 'Só entrou', tom: 'neutro' },
};

export const resolveu = (r) => r === 'concluiu' || r === 'outro';

const GENERICO = new Set(['mensagem', 'mensagem de voz']);
// Registros que o sistema grava sozinho, ou que não são uma tarefa da pessoa.
export const NAO_E_TAREFA = new Set([
  'comercial.aviso_cadastro', 'bot.abrir_whatsapp', 'contratacao.whatsapp_aberto',
  'documentos.resumo', 'novidades.raiz', 'Novidades do Raiz', 'feedback.registrar', 'Pesquisa de satisfação',
]);

// Feito pela Raiz ou por rotina no nome da pessoa: não é uso dela.
const DE_FORA = new Set(['claude', 'automacao', 'motor_documental']);
export const DO_ROBO = new Set(['bot', 'whatsapp', 'whatsapp_bot']);

export const diaLocal = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date(d));

export function somaDias(dia, n) {
  const d = new Date(dia + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function segundaDe(dia) {
  const dow = new Date(dia + 'T12:00:00Z').getUTCDay();
  return somaDias(dia, -((dow + 6) % 7));
}

// n semanas, da mais antiga para a atual. A atual vai só até hoje.
export function semanas(hoje, n) {
  const atual = segundaDe(hoje);
  return Array.from({ length: n }, (_, i) => {
    const inicio = somaDias(atual, -7 * (n - 1 - i));
    return { inicio, fim: i === n - 1 ? hoje : somaDias(inicio, 6) };
  });
}

// Aqui o robô já entregou o que a pessoa pediu e só ofereceu o próximo passo.
const JA_ENTREGOU = /^(agenda_navegar|pos_|nps_|novidade_pos|cobrar_pos)/;

export function estadoDoEvento(ev) {
  const partes = String(ev.detalhe || '').split(' · ');
  if (partes.includes('erro')) return 'erro';
  if (partes.includes('nao_identificado') || /^não entendi/i.test(ev.robo || '')) return 'nao_entendeu';
  if (partes.includes('aguardando_resposta')) return JA_ENTREGOU.test(ev.etapa || '') ? 'concluiu' : 'parou';
  return 'concluiu';
}

// Pergunta escrita ou falada à Raiz IA dentro do app.
export const perguntou = (e) => e.origem === 'app_ia' && Boolean(e.dados?.escreveu);
export const iaNaoSoube = (e) => Boolean(e.dados?.falhou) || String(e.detalhe || '').split(' · ').some((p) => ['erro', 'bloqueado', 'nao_identificado'].includes(p))
  || (e.dados?.intencoes || []).includes('nao_entendi') || (!e.dados?.sugeriu?.length && !e.dados?.intencoes?.length);

function fechar(eventos, pessoa) {
  const navegou = eventos.filter((e) => e.origem === 'app_nav');
  const uteis = eventos.filter((e) => e.origem !== 'app_login' && e.origem !== 'comunicacao' && e.origem !== 'app_nav'
    && !NAO_E_TAREFA.has(e.item));
  // Leitura por IA é etapa do caminho, não entrega: sozinha não conclui.
  const etapas = new Set(uteis.filter((e) => e.origem === 'app_ia' && !perguntou(e)).map((e) => e.item));
  const porFuncao = new Map();
  for (const e of uteis) {
    if (GENERICO.has(e.item)) continue;
    const estado = perguntou(e) ? (iaNaoSoube(e) ? 'nao_entendeu' : 'concluiu') : etapas.has(e.item) && e.origem !== 'bot' ? 'parou' : estadoDoEvento(e);
    const canal = e.origem === 'bot' ? 'robô' : 'app';
    const antes = porFuncao.get(e.item);
    // Vale o último estado; quem já concluiu não volta atrás.
    porFuncao.set(e.item, {
      nome: e.item,
      canal: antes && antes.canal !== canal ? 'app e robô' : canal,
      estado: antes?.estado === 'concluiu' ? 'concluiu' : estado,
      vezes: (antes?.vezes || 0) + 1,
    });
  }
  const funcoes = [...porFuncao.values()];
  // Se outra função foi concluída no app, a leitura por IA cumpriu o papel dela.
  if (funcoes.some((f) => f.estado === 'concluiu')) {
    for (const f of funcoes) if (etapas.has(f.nome)) f.estado = 'concluiu';
  }
  // Parou aqui, mas logo depois acertou o mesmo valor por outra função.
  for (const f of funcoes.filter((x) => x.estado === 'parou')) {
    const perguntas = uteis.filter((e) => e.item === f.nome && e.robo);
    const valores = new Set(perguntas.flatMap((e) => [...e.robo.matchAll(/R\$\s*([\d.]+,\d{2})/g)].map((m) => Number(m[1].replace(/\./g, '').replace(',', '.')))));
    const desde = perguntas.at(-1)?.quando;
    if (desde && uteis.some((e) => e.quando > desde && e.item !== f.nome && estadoDoEvento(e) === 'concluiu' && valores.has(Number(e.dados?.soma ?? e.dados?.valor)))) f.estado = 'outro';
  }
  const tem = (x) => funcoes.some((f) => f.estado === x);
  const soltos = uteis.filter((e) => GENERICO.has(e.item)).map(estadoDoEvento);
  let resultado;
  if (tem('concluiu')) resultado = !funcoes.every((f) => resolveu(f.estado)) ? 'parte' : tem('outro') ? 'outro' : 'concluiu';
  else if (tem('erro') || soltos.includes('erro') || navegou.some((e) => e.dados?.resultado === 'erro')) resultado = 'erro';
  else if (tem('nao_entendeu') || soltos.includes('nao_entendeu')) resultado = 'nao_entendeu';
  else if (tem('parou') || navegou.some((e) => e.dados?.resultado === 'desistiu')) resultado = 'parou';
  else if (eventos.some((e) => e.origem === 'bot')) resultado = 'conversou';
  else resultado = navegou.some((e) => e.item === 'nav.painel' || String(e.item).startsWith('ajuda.') || (e.item === 'nav.tela' && e.dados?.via !== 'abertura')) ? 'olhou' : 'entrou';

  const app = eventos.some((e) => e.origem.startsWith('app'));
  const bot = eventos.some((e) => e.origem === 'bot');
  const inicio = eventos[0].quando;
  const fim = eventos.at(-1).quando;
  return {
    pessoa, inicio, fim, dia: diaLocal(inicio), eventos, funcoes, resultado,
    minutos: Math.max(1, Math.round((new Date(fim) - new Date(inicio)) / 60000)),
    canal: app && bot ? 'app e robô' : bot ? 'robô' : 'app',
  };
}

export function montarSessoes(eventos, pessoa) {
  // Aviso que o robô mandou sozinho não é uso da pessoa.
  const lista = eventos
    .filter((e) => e.origem !== 'bot_envio' && !DE_FORA.has(e.dados?.canal))
    .sort((a, b) => new Date(a.quando) - new Date(b.quando));
  const grupos = [];
  let atual = [];
  for (const e of lista) {
    const ultimo = atual.at(-1);
    if (ultimo && new Date(e.quando) - new Date(ultimo.quando) > INTERVALO_MIN * 60000) {
      grupos.push(atual);
      atual = [];
    }
    atual.push(e);
  }
  if (atual.length) grupos.push(atual);
  return grupos
    // Comunicação exibida sem nenhum acesso não é sessão.
    .filter((g) => g.some((e) => e.origem !== 'comunicacao'))
    .map((g) => fechar(g, pessoa));
}

export function porFuncao(sessoes) {
  const m = new Map();
  for (const s of sessoes) {
    for (const f of s.funcoes) {
      const x = m.get(f.nome) || { nome: f.nome, sessoes: 0, concluidas: 0, pessoas: new Set() };
      x.sessoes += 1;
      if (f.estado === 'concluiu') x.concluidas += 1;
      x.pessoas.add(s.pessoa.chave);
      m.set(f.nome, x);
    }
  }
  return [...m.values()]
    .map((x) => ({ ...x, pessoas: x.pessoas.size }))
    .sort((a, b) => b.sessoes - a.sessoes || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function resumo(sessoes) {
  return {
    sessoes: sessoes.length,
    concluidas: sessoes.filter((s) => resolveu(s.resultado)).length,
    emParte: sessoes.filter((s) => s.resultado === 'parte').length,
    pessoas: new Set(sessoes.map((s) => s.pessoa.chave)).size,
  };
}

export const naSemana = (sessoes, sem) => sessoes.filter((s) => s.dia >= sem.inicio && s.dia <= sem.fim);
