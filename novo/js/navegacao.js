// VERSÃO: v1.4.0 (31/12/2026)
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
  'form.outro': 'Outro formulário', 'form.lancar_pesagem': 'Lançar pesagem', 'leite.producao': 'Produção de leite', ficha_membro: 'Ficha de um animal ou item do lote',
};
const ABAS = { contratos: 'usos e contratos', controles: 'controles', movimento: 'financeiro', arquivos: 'anexos', cobrancas: 'financeiro', renovacao: 'reajuste', partes: 'partes' };
// O código não guarda acento.
const ACENTOS = { acao: 'ação', cartao: 'cartão', competencia: 'competência', catalogo: 'catálogo', carencia: 'carência', custodia: 'custódia', diagnostico: 'diagnóstico', ferias: 'férias', historico: 'histórico', imovel: 'imóvel', ja: 'já', locatario: 'locatário', medio: 'médio', nao: 'não', observacao: 'observação', ocorrencia: 'ocorrência', posicao: 'posição', preco: 'preço', precos: 'preços', reuniao: 'reunião', revisao: 'revisão', rotulo: 'rótulo', saida: 'saída', serie: 'série', simulacao: 'simulação', varias: 'várias' };

// Código sem nome aparece legível, nunca some: tela nova do app não depende desta lista.
export function nomeDaTela(codigo) {
  if (Object.hasOwn(NOMES, codigo)) return NOMES[codigo];
  const ficha = String(codigo ?? '').match(/^(ativos\.ficha-ativo|contrato-ficha)\.(\w+)$/);
  if (ficha) return `${NOMES[ficha[1]]}, ${ABAS[ficha[2]] || ficha[2]}`;
  if (/^grupo\./.test(codigo)) return `Grupo de animais: ${codigo.slice(6).replace(/_/g, ' ')}`;
  const t = String(codigo ?? '').replace(/^(i|form)\./, '').replace(/[._-]+/g, ' ').trim().split(' ').map((w) => (Object.hasOwn(ACENTOS, w) ? ACENTOS[w] : w)).join(' ');
  return t ? t[0].toUpperCase() + t.slice(1) : 'Sem nome';
}

const DO_FINANCEIRO = new Set(['conciliacao', 'inadimplencia', 'recebimento-detalhe', 'socios', 'regras-conciliacao']);

// Título de uma etapa: a área e, depois dela, a aba.
export function tituloDaTela(codigo) {
  const nome = nomeDaTela(codigo);
  return DO_FINANCEIRO.has(codigo) ? `Financeiro: ${nome[0].toLowerCase()}${nome.slice(1)}` : nome.replace(', ', ': ');
}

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
