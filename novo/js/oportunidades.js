// VERSÃO: v1.0.0 (27/12/2026)
// Interações que não se resolveram em poucos passos. Módulo puro, com testes.
import { conversa, JA_ENTREGOU, OCULTAS, ondeParou } from './conversa.js';

export const PASSOS_BONS = 4; // respostas do robô até concluir

export const TIPOS = {
  sem_resolver: { nome: 'Não resolveu', ordem: 0 },
  outro_caminho: { nome: 'Resolveu por outro caminho', ordem: 1 },
  muitos_passos: { nome: 'Passos demais', ordem: 2 },
  sem_acao: { nome: 'Entrou e não fez nada', ordem: 3 },
};

// Navegar na agenda é leitura, não esforço.
const passosDe = (s, funcao) => s.eventos.filter((e) => e.origem === 'bot' && e.item === funcao
  && !OCULTAS.has(e.etapa) && !JA_ENTREGOU.test(e.etapa || '')).length;

const perguntaDe = (s, funcao) => conversa(s.eventos.filter((e) => e.item === funcao)).at(-1)?.texto;

function casosDe(s) {
  const l = [];
  for (const f of s.funcoes) {
    if (f.estado === 'outro') l.push(['outro_caminho', f.nome, `Parou em “${perguntaDe(s, f.nome)}” e acertou por outra função`]);
    else if (f.estado !== 'concluiu') l.push(['sem_resolver', f.nome, f.estado === 'parou' ? `Parou em “${perguntaDe(s, f.nome) || f.nome}”` : f.estado === 'erro' ? 'Deu erro' : 'O robô não entendeu']);
    else {
      const n = passosDe(s, f.nome);
      if (n > PASSOS_BONS) l.push(['muitos_passos', f.nome, `${n} respostas do robô até concluir`]);
    }
  }
  const soltas = s.eventos.filter((e) => /^mensagem/.test(e.item) && String(e.detalhe).includes('nao_identificado')).length;
  if (soltas) l.push(['sem_resolver', 'Mensagem não entendida', soltas === 1 ? 'O robô não entendeu' : `O robô não entendeu ${soltas} vezes`]);
  if (s.resultado === 'conversou' && !soltas && ondeParou(s.eventos)) l.push(['sem_resolver', 'Menu principal', 'Abriu o menu e não escolheu nada']);
  if (s.resultado === 'entrou') l.push(['sem_acao', 'App', 'Abriu o app e saiu sem usar nenhuma função']);
  return l;
}

export function montarOportunidades(sessoes) {
  const m = new Map();
  for (const s of sessoes) {
    for (const [tipo, funcao, texto] of casosDe(s)) {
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
