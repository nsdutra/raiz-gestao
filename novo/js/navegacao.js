// VERSÃO: v1.5.0 (31/12/2026)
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
  'faq.inicio': 'Página inicial da ajuda', 'i.contrato.bonus_tipo': 'Tipo de bônus do contrato', 'i.contrato.valor': 'Valor do contrato',
  'i.contrato.taxa': 'Taxa do contrato', 'i.contrato.descricao': 'Descrição do contrato', 'i.investimentos_hoje': 'Investimentos no Hoje',
  'form.outro': 'Outro formulário', outro: 'Outro painel', 'rel.outro': 'Outro relatório', 'form.lancar_pesagem': 'Lançar pesagem', 'leite.producao': 'Produção de leite', ficha_membro: 'Ficha de um animal ou item do lote',
};
// Painéis e relatórios de título fixo do app. O que não está na lista chega como "outro", sem o título, que pode ter nome de pessoa.
const PAINEIS = {
  a_classificar: 'A classificar', acesso_pelo_celular: 'Acesso pelo celular', acessos_recentes: 'Acessos recentes',
  adicionar_ao_holerite: 'Adicionar ao holerite', adicionar_papel: 'Adicionar papel', adicionar_uso: 'Adicionar uso', agenda: 'Agenda',
  agenda_de_um_bem: 'Agenda de um bem', agrupar_contratos: 'Agrupar contratos', agrupar_por: 'Agrupar por',
  ainda_nao_tenho_essa_resposta: 'Ainda não tenho essa resposta', alimentacao: 'Alimentação', anexar_documento: 'Anexar documento', anexos: 'Anexos',
  ano: 'Ano', ano_calendario: 'Ano-calendário', assinatura: 'Assinatura', assunto: 'Assunto', bancos: 'Bancos', campos_da_minuta: 'Campos da minuta',
  checklist_fiscal: 'Checklist fiscal', cobrancas: 'Cobranças', comparar_cotacoes: 'Comparar cotações', compartilhar: 'Compartilhar',
  condicoes: 'Condições', configuracao_inicial: 'Configuração inicial', conta: 'Conta', contas: 'Contas',
  contrato_de_trabalho: 'Contrato de trabalho', contrato_encerrado: 'Contrato encerrado', dados_do_contrato: 'Dados do contrato', de_quem: 'De quem',
  descobrir_o_que_e: 'Descobrir o que é', destino: 'Destino', distribuicao: 'Distribuição', distribuicao_aos_socios: 'Distribuição aos sócios',
  divisao: 'Divisão', divisao_societaria: 'Divisão societária', documentos_arquivados: 'Documentos arquivados', em_qual_tabela: 'Em qual tabela?',
  empreendimento: 'Empreendimento', enviar_documento: 'Enviar documento', escolher_alertas: 'Escolher alertas',
  especie_do_documento: 'Espécie do documento', excluir_este_movimento: 'Excluir este movimento?', exportar: 'Exportar',
  falar_com_a_equipe: 'Falar com a equipe', faltam_dados_para_a_minuta: 'Faltam dados para a minuta', fazenda: 'Fazenda',
  faca_sem_a_raiz_ia: 'Faça sem a Raiz IA', fechamento_da_competencia: 'Fechamento da competência', fechar_o_rateio: 'Fechar o rateio',
  filtrar: 'Filtrar', fiscal: 'Fiscal', fotos: 'Fotos', funcionario: 'Funcionário', funcionarios: 'Funcionários', ferias: 'Férias',
  gastos_para_alocar_em_viagem: 'Gastos para alocar em viagem', gerar_minuta_de_um_contrato_real: 'Gerar minuta de um contrato real',
  guia_da_casa: 'Guia da casa', historico: 'Histórico', imagem_pronta: 'Imagem pronta', importar_calendario: 'Importar calendário',
  importar_holerite: 'Importar holerite', imovel: 'Imóvel', indicadores: 'Indicadores', interessados: 'Interessados',
  itens_de_controle: 'Itens de controle', itens_a_venda: 'Itens à venda', lancamento: 'Lançamento', leitura_automatica: 'Leitura automática',
  ler_caderneta: 'Ler caderneta', ligar: 'Ligar', link_compartilhado: 'Link compartilhado', links_compartilhados: 'Links compartilhados',
  locacao: 'Locação', logo: 'Logo', lote: 'Lote', minhas_notificacoes: 'Minhas notificações', modelos_de_contrato: 'Modelos de contrato',
  mover_para_qual_adicional: 'Mover para qual adicional?', mes: 'Mês', no_roteiro: 'No roteiro', nota_da_gestao: 'Nota da gestão',
  nova_aplicacao: 'Nova aplicação', novidade_do_raiz: 'Novidade do Raiz', novo_compromisso: 'Novo compromisso', novo_contrato: 'Novo contrato',
  nao_entendi: 'Não entendi', o_que_voce_quer: 'O que você quer?', ordenar: 'Ordenar', pagos_fora_do_financeiro: 'Pagos fora do Financeiro',
  para_quem_e: 'Para quem é', partes: 'Partes', patrimonio: 'Patrimônio', pedidos: 'Pedidos', periodo: 'Período', pessoa: 'Pessoa',
  pessoa_de_fora: 'Pessoa de fora', pessoas: 'Pessoas', plano_com_a_ia: 'Plano com a IA', ponto_de_venda: 'Ponto de venda', precos: 'Preços',
  proprietario: 'Proprietário', quais_ativos_entram: 'Quais ativos entram?', qual_contrato: 'Qual contrato?',
  qual_destas_ajuda: 'Qual destas ajuda?', qual_destes: 'Qual destes?', qual_mes: 'Qual mês?', qual_socio: 'Qual sócio?',
  qual_e_o_credito_do_salario: 'Qual é o crédito do salário?', quitar: 'Quitar', ramo: 'Ramo', reabrir_o_rateio: 'Reabrir o rateio',
  reajuste: 'Reajuste', recebimento: 'Recebimento', recibo_de_aluguel: 'Recibo de aluguel', registrar_km: 'Registrar km',
  registrar_movimento: 'Registrar movimento', regras_usadas: 'Regras usadas', relatorio_do_gestor: 'Relatório do gestor',
  relatorios_de_investimentos: 'Relatórios de investimentos', relatorios_do_comercial: 'Relatórios do Comercial',
  remover_qual_fiador: 'Remover qual fiador?', resumo_da_conciliacao: 'Resumo da conciliação', revisar_o_mes: 'Revisar o mês', roteiro: 'Roteiro',
  salario_minimo: 'Salário mínimo', saude: 'Saúde', tabela_fipe: 'Tabela FIPE', tabelas_de_venda: 'Tabelas de venda', todos_os_fiis: 'Todos os FIIs',
  unir_partes: 'Unir partes', valor: 'Valor', ver_e_enviar: 'Ver e enviar', ver_o_app_de: 'Ver o app de',
  versoes: 'Versões', vincular_a_um_recebimento: 'Vincular a um recebimento', visao: 'Visão', voltar_para_previsto: 'Voltar para previsto?',
};
const RELATORIOS = {
  producao_de_leite: 'Produção de leite', vida_da_vaca: 'Vida da vaca', partos_e_inseminacao: 'Partos e inseminação', acerto_do_mes: 'Acerto do mês',
  ferias_dos_funcionarios: 'Férias dos funcionários', projecao_de_equilibrio: 'Projeção de equilíbrio', informe_para_o_ir: 'Informe para o IR',
  renda_na_aposentadoria: 'Renda na aposentadoria', despesas_e_onde_economizar: 'Despesas e onde economizar',
  relatorio_de_viagem: 'Relatório de viagem', viagens: 'Viagens', fluxo_de_caixa: 'Fluxo de caixa', visao_gerencial: 'Visão gerencial',
  retiradas_extraordinarias: 'Retiradas extraordinárias', relatorio_executivo: 'Relatório executivo',
  investimentos_no_patrimonio: 'Investimentos no patrimônio', pedidos_do_mes: 'Pedidos do mês', itens_mais_vendidos: 'Itens mais vendidos',
  faturamento_por_cliente: 'Faturamento por cliente', vendas_por_ponto_de_venda: 'Vendas por ponto de venda',
  margem_por_item_e_safra: 'Margem por item e safra', funil_de_interessados: 'Funil de interessados', recebiveis_das_vendas: 'Recebíveis das vendas',
  entregas: 'Entregas', precos_e_tabelas: 'Preços e tabelas', balanco_entre_pessoas_analitico: 'Balanço entre pessoas · analítico',
  ativos_e_contratos_por_pessoa: 'Ativos e contratos por pessoa', exposicao_ao_fgc: 'Exposição ao FGC', renda_variavel: 'Renda variável',
  evolucao_da_carteira: 'Evolução da carteira', proventos_e_rendimentos: 'Proventos e rendimentos',
  custos_dos_investimentos: 'Custos dos investimentos', indices_liquidez_e_projecao: 'Índices, liquidez e projeção',
  patrimonio_do_mes: 'Patrimônio do mês', cadastro_da_carteira: 'Cadastro da carteira', cadastro_de_partes_e_pessoas: 'Cadastro de partes e pessoas',
  acompanhamento_do_mes: 'Acompanhamento do mês', ficha_financeira_do_imovel: 'Ficha financeira do imóvel',
  resultados_analitico: 'Resultados analítico', distribuicao_aos_socios: 'Distribuição aos sócios', lista_do_financeiro: 'Lista do Financeiro',
};
const CAMPOS = {
  nome_exibicao: 'nome', tipo_detalhe_id: 'tipo', empreendimento_id: 'empreendimento', valor_referencia: 'valor de referência', area_m2: 'área',
  finalidade_uso: 'finalidade', situacao_uso: 'situação de uso', observacao: 'observação', cib: 'CIB', cib_nirf: 'CIB', cpf: 'CPF',
  destinacao: 'destinação', aluguel_desejado: 'aluguel esperado', data_nascimento: 'data de nascimento', data_aquisicao: 'data da compra',
  grau_parentesco: 'parentesco', valor_aquisicao: 'valor de compra', uf_emplacamento: 'UF de emplacamento', renavam: 'RENAVAM', ccir: 'CCIR',
  km: 'quilometragem', compra: 'dados da compra', saude: 'dado de saúde', matricula: 'matrícula', endereco_rua: 'rua', endereco_num: 'número',
  endereco_comp: 'complemento', endereco_bairro: 'bairro', endereco_cidade: 'cidade', endereco_cep: 'CEP', codigo_iptu: 'IPTU',
  titulo_obra: 'título da obra', municipio_sede: 'município da sede', uf_sede: 'UF da sede', raca: 'raça', especie: 'espécie',
  potencia_cv: 'potência', irrigacao: 'irrigação', localizacao: 'como chegar', horimetro: 'horímetro', descricao: 'descrição',
  descricao_livre: 'descrição', numero_serie: 'número de série',
};
const ABAS = { contratos: 'usos e contratos', controles: 'controles', movimento: 'financeiro', arquivos: 'anexos', cobrancas: 'financeiro', renovacao: 'reajuste', partes: 'partes' };
// O código não guarda acento.
const ACENTOS = { acao: 'ação', cartao: 'cartão', competencia: 'competência', catalogo: 'catálogo', carencia: 'carência', custodia: 'custódia', diagnostico: 'diagnóstico', ferias: 'férias', historico: 'histórico', imovel: 'imóvel', ja: 'já', locatario: 'locatário', medio: 'médio', nao: 'não', observacao: 'observação', ocorrencia: 'ocorrência', posicao: 'posição', preco: 'preço', precos: 'preços', reuniao: 'reunião', revisao: 'revisão', rotulo: 'rótulo', saida: 'saída', serie: 'série', simulacao: 'simulação', varias: 'várias' };

// Código sem nome aparece legível, nunca some: tela nova do app não depende desta lista.
export function nomeDaTela(codigo) {
  if (/\s/.test(codigo ?? '')) return codigo; // o banco já trouxe a pergunta por extenso
  if (Object.hasOwn(NOMES, codigo)) return NOMES[codigo];
  const ficha = String(codigo ?? '').match(/^(ativos\.ficha-ativo|contrato-ficha)\.(\w+)$/);
  if (ficha) return `${NOMES[ficha[1]]}, ${ABAS[ficha[2]] || ficha[2]}`;
  const fixo = String(codigo ?? '').match(/^(pnl|rel)\.(\w+)$/);
  if (fixo) { const nome = (fixo[1] === 'rel' ? RELATORIOS : PAINEIS)[fixo[2]]; if (nome) return fixo[1] === 'rel' ? `Relatório: ${nome}` : nome; }
  if (/^grupo\./.test(codigo)) return `Grupo de animais: ${codigo.slice(6).replace(/_/g, ' ')}`;
  const t = String(codigo ?? '').replace(/^(i|form|pnl)\./, '').replace(/[._-]+/g, ' ').trim().split(' ').map((w) => (Object.hasOwn(ACENTOS, w) ? ACENTOS[w] : w)).join(' ');
  return t ? t[0].toUpperCase() + t.slice(1) : 'Sem nome';
}

export const nomeDoCampo = (c) => (Object.hasOwn(CAMPOS, c) ? CAMPOS[c] : nomeDaTela(c).toLowerCase());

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
