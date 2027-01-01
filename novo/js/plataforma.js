// VERSÃO: v1.1.0 (01/01/2027)
// Regras da tela Plataforma: IA, rotinas e vencimentos. Módulo puro, com testes.
export const PARTES = { ia: 'IA', rotinas: 'Rotinas', vencimentos: 'Vencimentos', versoes: 'Versões' };

const ROTINAS = {
  'diario-eventos-raiz-patrimonio': 'Resumo diário e cobranças', 'capturar-indicadores-raiz-patrimonio': 'Indicadores econômicos',
  'cotacoes-captura-raiz': 'Tesouro e estimativas', 'cotacoes-captura-cvm-raiz': 'Cotas da CVM', 'cotacoes-brapi-raiz': 'Cotações da bolsa',
  'fundos-documentos-raiz': 'Relatórios dos gestores', 'fundos-documentos-cvm-raiz': 'Informes da CVM', 'fipe-valores-raiz': 'Tabela FIPE', 'proventos-baixa-raiz': 'Baixa de proventos',
  'licencas-transicionar-vencidas': 'Licenças vencidas', 'ia-gasto-conferir-raiz': 'Gasto de IA', 'encerrar-ocorrencias-passadas': 'Encerrar ocorrências passadas',
  'agenda-pedidos-expirar-raiz': 'Expirar pedidos da agenda', 'status-rotina-diaria-raiz-patrimonio': 'Mudança automática de status',
  'rotina-casa-semanal-raiz-patrimonio': 'Rotina da casa', 'alimentacao-semanal-raiz-patrimonio': 'Alimentação da semana',
};
export const nomeRotina = (c) => ROTINAS[c] || c.replace(/-raiz(-patrimonio)?$/, '').replaceAll('-', ' ');

// Tom, nome na tela e ordem na lista. "Disparou" não confirma o resultado: a rotina não grava o fim.
export const RESULTADOS = {
  falhou: ['agora', 'Falhou', 0], atrasada: ['agora', 'Não rodou', 1], sem_registro: ['atencao', 'Sem resposta', 2], parcial: ['atencao', 'Em parte', 3],
  nunca: ['neutro', 'Ainda não rodou', 4], disparou: ['neutro', 'Disparou', 5], ok: ['ok', 'Ok', 6],
};
export const ordenarRotinas = (l) => [...l].sort((a, b) => RESULTADOS[a.resultado][2] - RESULTADOS[b.resultado][2] || nomeRotina(a.codigo).localeCompare(nomeRotina(b.codigo), 'pt-BR'));

// Agenda do cron (em UTC) → texto em horário de Brasília. Só os formatos que usamos; o resto aparece como está.
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export function agenda(cron) {
  const [mi, h, dia, , sem] = cron.split(' ');
  const faixa = mi.match(/^(\d+)-(\d+)\/\d+$/);
  if (faixa && /^\d+$/.test(h) && Number(h) >= 3 && dia === '*' && sem === '*') return `todo dia, de ${h - 3}:${faixa[1].padStart(2, '0')} a ${h - 3}:${faixa[2].padStart(2, '0')}`;
  if (!/^\d+$/.test(mi) || !/^\d+$/.test(h)) return cron;
  const local = Number(h) - 3;
  const volta = local < 0 ? 1 : 0;
  const quando = `${(local + 24) % 24}:${mi.padStart(2, '0')}`;
  if (/^\d+$/.test(dia)) return `todo dia ${Number(dia) - volta || 'último'}, ${quando}`;
  const dias = dia.match(/^(\d+)-(\d+)$/);
  if (dias) return volta ? cron : `do dia ${dias[1]} ao ${dias[2]}, ${quando}`;
  if (sem === '1-5' && !volta) return `dias úteis, ${quando}`;
  if (/^\d$/.test(sem)) return `${DIAS[(Number(sem) - volta + 7) % 7]}, ${quando}`;
  return sem === '*' ? `todo dia, ${quando}` : cron;
}

const FUNCOES = [
  [/chamarGemini/, 'Conversa e voz no robô'], [/consultor-manutencao/, 'Consultor de manutenção'], [/motor_documental/, 'Leitura de documentos'], [/cartao-descobrir/, 'Descobrir compra do cartão'],
  [/triagemMidia/, 'Triagem de foto e arquivo no robô'], [/investimentos-ler-print/, 'Leitura de investimentos'], [/FaturaCartao/, 'Leitura de fatura'], [/fundos-documentos/, 'Relatórios de fundos'],
  [/leite-ouvir/, 'Ouvir produção de leite'], [/extracaoComprovante/, 'Leitura de comprovante'], [/boletoCobranca/, 'Leitura de boleto'], [/extrato/i, 'Leitura de extrato'],
];
export const nomeFuncao = (o) => FUNCOES.find(([r]) => r.test(o))?.[1] || String(o || 'Sem origem').split('.').pop().replaceAll('_', ' ');
export function porFuncao(l) {
  const m = new Map();
  for (const x of l) {
    const n = nomeFuncao(x.origem);
    const a = m.get(n) || { nome: n, chamadas: 0, falhas: 0, usd: 0 };
    m.set(n, { nome: n, chamadas: a.chamadas + Number(x.chamadas), falhas: a.falhas + Number(x.falhas), usd: a.usd + Number(x.usd) });
  }
  return [...m.values()].sort((a, b) => b.usd - a.usd || b.chamadas - a.chamadas);
}
const ERROS = { indisponivel: 'fora do ar', sobrecarga: 'sobrecarga', limite_conta: 'conta bloqueada', pedido: 'pedido recusado', chave: 'chave inválida' };
export const nomeErro = (f) => `${ERROS[f.tipo] || f.tipo || 'erro'}${f.codigo ? ` (${f.codigo})` : ''}`;

export function porMes(l) {
  const m = new Map();
  for (const x of l) m.set(x.mes, (m.get(x.mes) || 0) + Number(x.usd));
  return [...m].sort().map(([mes, usd]) => ({ mes, usd }));
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeMes = (m) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;

// Texto digitado → valor em dólar. Vazio tira o limite; inválido devolve undefined.
export function lerLimite(t) {
  const s = String(t).trim().replace(',', '.');
  if (s === '') return null;
  return /^\d+(\.\d{1,2})?$/.test(s) && Number(s) > 0 ? Number(s) : undefined;
}

export const faltam = (dia, hoje) => Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 864e5);
export function prazo(v, hoje) {
  if (!v.vence) return { tom: 'atencao', nome: 'Sem data' };
  const d = faltam(v.vence, hoje);
  if (d < 0) return v.recorrente ? { tom: 'atencao', nome: 'Em aberto' } : { tom: 'agora', nome: 'Vencido' };
  const nome = d === 0 ? 'Hoje' : `${d} ${d === 1 ? 'dia' : 'dias'}`;
  return { tom: v.recorrente ? 'neutro' : d <= 15 ? 'agora' : d <= 60 ? 'atencao' : 'ok', nome };
}
// O aviso do app sai pela data da ocorrência; se ela ficou para trás, avisa no dia errado.
export const avisoErrado = (v) => !v.recorrente && !!v.aviso && !!v.vence && v.aviso !== v.vence;

// De que a plataforma depende e como reconhecer o vencimento já cadastrado.
const DEPENDE = [
  [/claude|anthropic/i, 'Claude (Anthropic)'], [/gemini/i, 'Gemini (Google)'], [/github/i, 'GitHub'], [/supabase/i, 'Supabase'],
  [/whatsapp|meta\b/i, 'WhatsApp (Meta)', 'Robô e avisos'], [/google agenda|agenda google/i, 'Google Agenda', 'Reuniões'], [/dom[ií]nio/i, 'Domínio raizpatrimonio.com.br', 'Todos os endereços'],
];
export const semCadastro = (l) => DEPENDE.filter(([r]) => !l.some((v) => r.test(v.titulo))).map(([, nome, uso]) => ({ nome, uso: uso || 'Funcionamento do Raiz' }));

// Fonte de fora (Banco Central, bolsa, FIPE). Uma falha pode ser passageira; duas rodadas seguidas viram aviso em Hoje.
export function situacaoFonte(f) {
  const n = Number(f.seguidas);
  return n >= 2 ? { tom: 'agora', nome: 'Fora do ar' } : n === 1 ? { tom: 'atencao', nome: 'Falhou na última' } : { tom: 'ok', nome: 'Ok' };
}
export const fontesFora = (l) => (l || []).filter((f) => Number(f.seguidas) >= 2);

// Sinais que sobem para a tela Hoje.
export function sinais(d) {
  const itens = [];
  const ruins = d.rotinas.filter((r) => ['falhou', 'atrasada', 'sem_registro'].includes(r.resultado));
  if (ruins.length) itens.push({ id: 'rotina', nivel: 'agora', titulo: 'Rotina com falha', texto: 'O agendador disparou, mas a rotina não terminou bem.', linhas: ruins.map((r) => [nomeRotina(r.codigo), r.erro || RESULTADOS[r.resultado][1].toLowerCase()]) });
  const fora = fontesFora(d.fontes);
  if (fora.length) itens.push({ id: 'fonte', nivel: 'agora', titulo: 'Fonte fora do ar', texto: 'Falhou em duas ou mais rodadas seguidas. Os valores que dependem dela param de atualizar para todos os clientes.', linhas: fora.map((f) => [f.fonte, `${f.seguidas} rodadas seguidas, desde ${f.desde.slice(8, 10)}/${f.desde.slice(5, 7)}${f.erro ? `. ${f.erro}` : ''}`]) });
  const perto = d.vencimentos.filter((v) => !v.recorrente && v.vence && faltam(v.vence, d.hoje) <= 30);
  if (perto.length) itens.push({ id: 'vencimento', nivel: perto.some((v) => faltam(v.vence, d.hoje) <= 15) ? 'agora' : 'semana', titulo: 'Chave ou crédito vencendo', texto: 'Quando vence, o serviço que depende dela para.', linhas: perto.map((v) => [v.titulo, prazo(v, d.hoje).nome.toLowerCase()]) });
  return itens;
}
