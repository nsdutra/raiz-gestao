// VERSÃO: v1.3.0 (31/12/2026)
// Regras puras da navegação no app: o banco guarda códigos de tela, aqui eles viram nomes.
const NOMES = {
  hoje: 'Hoje', 'hoje.minha_gestao': 'Hoje, Minha gestão', 'hoje.raio_x': 'Hoje, Raio-X', ativos: 'Patrimônio',
  'ativos.home': 'Patrimônio', 'ativos.ficha-ativo': 'Ficha do ativo', 'ativos.ficha-item-controle': 'Ficha do item de controle',
  'ativos.alertas': 'Alertas', 'ativos.licenca': 'Licença', 'ativos.minha-empresa': 'Minha empresa', 'ativos.pessoas': 'Pessoas',
  'ativos.sobre': 'Sobre', imoveis: 'Imóveis', 'imovel-ficha': 'Ficha do imóvel', contratos: 'Contratos',
  'contrato-ficha': 'Ficha do contrato', resumo: 'Financeiro, resumo do mês', mensal: 'Financeiro, recebimentos do mês',
  saidas: 'Financeiro, saídas', conciliacao: 'Conciliação', inadimplencia: 'Inadimplência', 'recebimento-detalhe': 'Detalhe do recebimento',
  relatorios: 'Relatórios', 'relatorios-catalogo': 'Relatórios, catálogo', alertas: 'Alertas', socios: 'Sócios', partes: 'Partes',
  pessoas: 'Pessoas', minutas: 'Minutas', 'minha-empresa': 'Minha empresa', licenca: 'Licença', sobre: 'Sobre', vitrine: 'Vitrine',
  'links-vitrine': 'Links da vitrine', fiscal: 'Fiscal', 'fiscal-competencia': 'Fiscal, competência',
  'regras-conciliacao': 'Regras de conciliação', raiz_ia: 'Raiz IA', importar_ia: 'Importar com IA', menu_conta: 'Menu das iniciais',
  suporte: 'Suporte', busca: 'Busca', 'i.explicar_status_conciliacao': 'Status da conciliação', 'i.desconto_energia': 'Desconto energia',
  'i.aluguel_antecipado': 'Aluguel antecipado', 'i.ativo.performance': 'Performance do ativo', 'i.ativo.cib': 'CIB',
  'i.ativo.situacao-uso': 'Situação de uso', 'i.ativo.destinacao': 'Destinação',
};

// Código sem nome aparece legível, nunca some: tela nova do app não depende desta lista.
export function nomeDaTela(codigo) {
  if (Object.hasOwn(NOMES, codigo)) return NOMES[codigo];
  const t = String(codigo ?? '').replace(/^(i|form)\./, '').replace(/[._-]+/g, ' ').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : 'Sem nome';
}

const FINANCEIRO = new Set(['resumo', 'mensal', 'saidas', 'conciliacao', 'inadimplencia', 'recebimento-detalhe', 'socios', 'regras-conciliacao']);
const LISTA_DA_FICHA = { 'ativos.ficha-ativo': 'ativos', 'ativos.ficha-item-controle': 'ativos', 'imovel-ficha': 'imoveis', 'contrato-ficha': 'contratos' };

// Telas da mesma área, abertas em seguida, são uma etapa só.
export const areaDaTela = (codigo) => (FINANCEIRO.has(codigo) ? 'Financeiro' : /^hoje(\.|$)/.test(codigo ?? '') ? 'Hoje' : nomeDaTela(codigo));
// A lista de onde se abre a ficha, ou undefined quando a tela não é ficha.
export const fichaDe = (codigo) => LISTA_DA_FICHA[codigo];

// Linhas do banco em ordem, com códigos de mesmo nome somados.
export function maisAbertas(linhas) {
  const m = new Map();
  for (const l of linhas) m.set(nomeDaTela(l.acao), (m.get(nomeDaTela(l.acao)) || 0) + Number(l.qtd));
  return [...m].map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes);
}

// Quem o filtro alcança. A mesma pessoa pode ter um cadastro em cada empresa.
export const noFiltro = (pessoas, f) => pessoas.filter((p) => (!f.pessoa || p.chave === f.pessoa) && (!f.empresa || p.empresa === f.empresa));

// O banco lê uma empresa e um cadastro por vez: o filtro vira a menor lista de leituras.
export function alvosDaLeitura(pessoas, f) {
  if (!f.pessoa && !f.empresa) return [{ cliente: null, pessoa: null }];
  const l = noFiltro(pessoas, f);
  return f.pessoa ? l.map((p) => ({ cliente: p.cliente, pessoa: p.id })) : [...new Set(l.map((p) => p.cliente))].map((cliente) => ({ cliente, pessoa: null }));
}

// Um grupo por empresa, em ordem alfabética, sem somar uma na outra.
export function porEmpresa(lista, empresaDe) {
  const m = new Map();
  for (const x of lista) m.set(empresaDe(x), [...(m.get(empresaDe(x)) || []), x]);
  return [...m].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
}
