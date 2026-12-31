// VERSÃO: v1.3.0 (31/12/2026)
// Interações que não se resolveram em poucos passos. Módulo puro, com testes.
import { nomeDaTela } from './navegacao.js';
import { estadoDoEvento } from './sessoes.js';
import { conversa, JA_ENTREGOU, OCULTAS, ondeParou, perguntasDe, repetidas } from './conversa.js';

export const PASSOS_BONS = 4; // respostas do robô até concluir

export const META_ABERTURA_MS = 3000;
export const ABERTURA_LENTA_MS = 8000;

export const TIPOS = {
  sem_resolver: { nome: 'Não resolveu', ordem: 0 },
  sem_salvar: { nome: 'Abriu e não gravou', ordem: 1 },
  outro_caminho: { nome: 'Resolveu por outro caminho', ordem: 2 },
  muitos_passos: { nome: 'Passos demais', ordem: 3 },
  lento: { nome: 'Demorou para abrir', ordem: 4 },
  sem_acao: { nome: 'Entrou e não fez nada', ordem: 5 },
};

// Navegar na agenda é leitura, não esforço.
const passosDe = (s, funcao) => s.eventos.filter((e) => e.origem === 'bot' && e.item === funcao
  && !OCULTAS.has(e.etapa) && !JA_ENTREGOU.test(e.etapa || '')).length;

const perguntaDe = (s, funcao) => conversa(s.eventos.filter((e) => e.item === funcao)).at(-1)?.texto;

// Cada caso: tipo, onde aconteceu (função, formulário ou App) e o que houve.
export function casosDaSessao(s) {
  const l = [];
  for (const f of s.funcoes) {
    if (f.estado === 'outro') l.push(['outro_caminho', f.nome, `Parou em “${perguntaDe(s, f.nome)}” e acertou por outra função`]);
    else if (f.estado !== 'concluiu') l.push(['sem_resolver', f.nome, f.estado === 'parou' ? `Parou em “${perguntaDe(s, f.nome) || f.nome}”` : f.estado === 'erro' ? 'Deu erro' : f.canal === 'app' ? 'A Raiz IA não entendeu a pergunta' : 'O robô não entendeu']);
    else {
      const n = passosDe(s, f.nome);
      if (n > PASSOS_BONS) l.push(['muitos_passos', f.nome, `${n} respostas do robô até concluir`]);
    }
  }
  const soltas = s.eventos.filter((e) => /^mensagem/.test(e.item) && estadoDoEvento(e) === 'nao_entendeu').length;
  if (soltas) l.push(['sem_resolver', 'Mensagem não entendida', soltas === 1 ? 'O robô não entendeu' : `O robô não entendeu ${soltas} vezes`]);
  if (s.resultado === 'conversou' && !soltas && ondeParou(s.eventos)) l.push(['sem_resolver', 'Menu principal', 'Abriu o menu e não escolheu nada']);
  for (const e of s.eventos.filter((x) => x.origem === 'app_nav' && ['desistiu', 'erro'].includes(x.dados?.resultado))) {
    const codigo = e.dados.tela;
    l.push(e.dados.resultado === 'erro' ? ['sem_resolver', `form:${codigo}`, `${nomeDaTela(codigo)} deu erro ao gravar`] : ['sem_salvar', `form:${codigo}`, `Abriu ${nomeDaTela(codigo)} e saiu sem gravar`]);
  }
  for (const e of s.eventos.filter((x) => x.item === 'ajuda.atalho' && x.dados?.via === 'nao_ajudou')) l.push(['sem_resolver', `ajuda:${e.dados.tela}`, `Disse que “${e.dados.titulo || nomeDaTela(e.dados.tela)}” não ajudou`]);
  for (const p of repetidas(perguntasDe(s.eventos))) l.push(['sem_resolver', 'Pergunta repetida', `Perguntou ${p.vezes} vezes: “${p.texto}”`]);
  const abertura = Math.max(0, ...s.eventos.map((e) => Number(e.dados?.abertura_ms) || 0));
  if (abertura > ABERTURA_LENTA_MS) l.push(['lento', 'App', `O Hoje levou ${(abertura / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s para aparecer.`]);
  // O tempo de abertura chega do banco já sem a escolha da empresa. Sem registro de telas não dá para dizer que a pessoa não fez nada.
  const telas = s.eventos.filter((e) => e.item === 'nav.tela').length;
  if (telas && s.resultado === 'entrou') l.push(['sem_acao', 'App', 'Abriu o app e não saiu da primeira tela']);
  if (telas && s.resultado === 'olhou' && !s.eventos.some((e) => /^rel\./.test(e.dados?.tela || ''))) l.push(['sem_acao', 'App', `Olhou o app por ${s.minutos} min e não usou nenhuma função`]);
  if (s.resultado === 'conversou' && !l.length && s.eventos.some((e) => e.item === 'novidades.raiz')) l.push(['sem_resolver', 'Novidade do robô', 'A conversa acabou na novidade, sem chegar ao que a pessoa queria']);
  return l;
}

export function montarOportunidades(sessoes) {
  const m = new Map();
  for (const s of sessoes) {
    for (const [tipo, onde, texto] of casosDaSessao(s)) {
      const funcao = /^(form|ajuda):/.test(onde) ? (onde.startsWith('ajuda:') ? 'Explicação do app' : nomeDaTela(onde.slice(5))) : onde;
      const id = `${tipo}|${funcao}`;
      const x = m.get(id) || { id, tipo, funcao, casos: [], pessoas: new Set() };
      x.casos.push({ pessoa: s.pessoa.nome, empresa: s.pessoa.empresa, quando: s.inicio, texto });
      x.pessoas.add(s.pessoa.chave);
      m.set(id, x);
    }
  }
  return [...m.values()].map((x) => ({ ...x, pessoas: x.pessoas.size }))
    .sort((a, b) => TIPOS[a.tipo].ordem - TIPOS[b.tipo].ordem || b.pessoas - a.pessoas || b.casos.length - a.casos.length);
}
