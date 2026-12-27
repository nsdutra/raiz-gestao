// VERSÃO: v1.1.0 (27/12/2026)
// Quem entra na conta de uso. Módulo puro.
export const chaveDe = (nome) => String(nome || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

const ehTeste = (t) => /(^|\s)testes?(\s|$)/.test(chaveDe(t));

// Motivo para deixar de fora por padrão, ou null. A pessoa pode mudar na tela.
export function motivoFora(p, meus) {
  if (meus.ids.has(p.id)) return 'Seu login';
  const primeiro = chaveDe(p.nome).split(' ')[0];
  if (primeiro && meus.primeirosNomes.has(primeiro)) return 'Mesmo nome que o seu';
  if (ehTeste(p.empresa) || ehTeste(p.nome)) return 'Teste';
  return null;
}

export const meusCadastros = (linhas) => ({
  ids: new Set(linhas.map((l) => l.id)),
  primeirosNomes: new Set(linhas.map((l) => chaveDe(l.nome).split(' ')[0]).filter(Boolean)),
});

export function contaPessoa(p, meus, ajustes) {
  if (p.id in ajustes) return ajustes[p.id];
  return motivoFora(p, meus) === null;
}
