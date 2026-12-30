// VERSÃO: v1.0.0 (29/12/2026)
// Regras fiscais versionadas. Módulo puro, com testes. Mudar um valor é sempre criar uma versão nova.
const GRUPOS = [
  ['Pessoa física', /^(limite_|faixa_atencao|obrigatoriedade_documento_pf)/],
  ['Alíquotas e redutores', /^(cbs_|ibs_|redutor_|reducao_)/],
  ['Nota fiscal', /^(ctribnac_|nbs_|obrigatoriedade_|gatilho_|consolidacao_|retencao_)/],
  ['CIB', /^cib_/],
  ['Imposto de renda e folha', /^(irrf_|irpf_|inss_)/],
];
const NOMES = {
  limite_enquadramento_pf_locacao: 'Receita anual de locação', limite_pf_locacao_qtd_imoveis: 'Imóveis locados no ano',
  limite_pf_ano_corrente_excesso_pct: 'Excesso no ano corrente', limite_pf_alienacao_qtd_imoveis: 'Imóveis vendidos no ano',
  limite_pf_construidos_5anos_qtd: 'Imóveis construídos e vendidos', faixa_atencao_pf_pct: 'Ponto de atenção do Raiz',
  obrigatoriedade_documento_pf: 'Documento fiscal da pessoa física', cbs_aliquota_teste_2026: 'CBS de teste, 2026',
  ibs_aliquota_teste_2026: 'IBS de teste, 2026', redutor_locacao_imovel_pct: 'Redução na locação',
  reducao_aliquota_imoveis_demais_pct: 'Redução nas demais operações', redutor_social_locacao_residencial: 'Redutor social residencial',
  ctribnac_locacao: 'Código de locação', ctribnac_cessao_onerosa: 'Código de cessão onerosa', ctribnac_arrendamento: 'Código de arrendamento',
  ctribnac_servidao_cessao_uso: 'Código de servidão e cessão de uso', ctribnac_permissao_uso: 'Código de permissão de uso',
  nbs_locacao_residencial: 'NBS residencial', nbs_locacao_nao_residencial: 'NBS não residencial',
  obrigatoriedade_nfse_locacao_pj: 'NFS-e de locação', obrigatoriedade_nfse_locacao_simples: 'NFS-e de locação, Simples',
  gatilho_documento: 'Quando nasce o documento', consolidacao_permitida: 'Juntar recebimentos em uma nota',
  retencao_documento_fiscal_anos: 'Guarda do documento, em anos', cib_exigivel_desde_capitais: 'CIB nas capitais',
  cib_exigivel_desde_demais: 'CIB nos demais municípios', irrf_tabela_mensal: 'IRRF mensal', irpf_tabela_anual: 'IRPF anual',
  irpf_mapa_codigos: 'Códigos do informe de IR', inss_tabela_empregado: 'INSS do empregado',
};
export const BASES = { maduro: 'Confirmada', parcial: 'Parcial', incerto: 'Incerta' };
export const base = (m) => (m ? `Base ${BASES[m].toLowerCase()}` : 'Critério do Raiz');
export const nome = (c) => { const t = NOMES[c] || c.replaceAll('_', ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
export const data = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');
export const numerico = (t) => ['numero', 'percentual', 'moeda'].includes(t);
const tabela = (l) => l.tipo_valor === 'texto' && /^\s*[{[]/.test(l.valor_texto ?? '');
export const semValor = (l) => l.valor == null && !l.valor_texto;

export function mostrar(l) {
  if (semValor(l)) return 'Sem valor';
  if (tabela(l)) return 'Tabela';
  if (l.tipo_valor === 'data') return data(l.valor_texto);
  if (!numerico(l.tipo_valor) || l.valor == null) return l.valor_texto;
  const casas = l.tipo_valor === 'moeda' ? 2 : 0;
  const n = Number(l.valor).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 6 });
  return l.tipo_valor === 'moeda' ? `R$ ${n}` : l.tipo_valor === 'percentual' ? `${n}%` : n;
}
// O que vai para o campo de edição.
export const editavel = (l) => (numerico(l.tipo_valor) && l.valor != null ? Number(l.valor).toLocaleString('pt-BR', { maximumFractionDigits: 6, useGrouping: false })
  : tabela(l) ? JSON.stringify(JSON.parse(l.valor_texto), null, 1) : l.valor_texto ?? '');

// "0,9", "0.9", "240.000" e "240.000,50" são lidos como a pessoa escreveu. Devolve { valor, valor_texto } ou { erro }.
export function lerValor(antiga, bruto) {
  const t = bruto.trim();
  if (!t) return { erro: 'Informe o valor.' };
  if (numerico(antiga.tipo_valor)) {
    const limpo = t.includes(',') ? t.replaceAll('.', '').replace(',', '.') : /^[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t;
    if (!/^\d+(\.\d+)?$/.test(limpo)) return { erro: 'Use só números, como 240.000,00 ou 0,9.' };
    const n = Number(limpo);
    if (antiga.tipo_valor === 'percentual' && n > 100) return { erro: 'Percentual vai até 100.' };
    return { valor: n, valor_texto: null };
  }
  if (tabela(antiga)) {
    try {
      const j = JSON.parse(t);
      const velha = JSON.parse(antiga.valor_texto);
      const falta = Object.keys(velha).filter((k) => !Object.hasOwn(j, k));
      return falta.length ? { erro: `Falta na tabela: ${falta.join(', ')}.` } : { valor: null, valor_texto: t };
    } catch { return { erro: 'A tabela está fora do formato. Confira vírgulas, aspas e colchetes.' }; }
  }
  return { valor: null, valor_texto: t };
}

const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const vale = (l, hoje) => l.status === 'vigente' && l.vigencia_inicio <= hoje && (!l.vigencia_fim || l.vigencia_fim >= hoje);

// Uma linha por regra: a versão que vale hoje, ou a mais nova que não foi revogada.
export function regras(linhas, hoje) {
  const por = new Map();
  for (const l of linhas) por.set(l.chave, [...(por.get(l.chave) || []), l]);
  return [...por].map(([chave, v]) => {
    const versoes = v.sort((a, b) => b.versao - a.versao);
    const atual = versoes.find((l) => vale(l, hoje)) || versoes.find((l) => l.status !== 'revogada') || versoes[0];
    const proxima = versoes.find((l) => l.status === 'vigente' && l.vigencia_inicio > hoje);
    const acaba = vale(atual, hoje) && atual.vigencia_fim && !proxima && dias(hoje, atual.vigencia_fim) <= 60;
    const estado = !vale(atual, hoje) ? (proxima ? ['neutro', `Vale em ${data(proxima.vigencia_inicio)}`] : ['atencao', semValor(atual) ? 'Sem valor' : 'Não vale hoje'])
      : acaba ? ['atencao', `Termina em ${data(atual.vigencia_fim).slice(0, 5)}`] : ['ok', 'Vale'];
    return { chave, nome: nome(chave), grupo: GRUPOS.find(([, r]) => r.test(chave))?.[0] || 'Outras', atual, versoes, proxima, estado, atencao: estado[0] === 'atencao' };
  });
}
export function porGrupo(l) {
  const ordem = [...GRUPOS.map(([g]) => g), 'Outras'];
  return ordem.map((g) => [g, l.filter((r) => r.grupo === g)]).filter(([, x]) => x.length);
}
const sem = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const contem = (r, busca) => !busca.trim() || sem(`${r.nome} ${r.chave} ${r.atual.descricao} ${r.atual.fonte_nome}`).includes(sem(busca.trim()));

export function resumo(l) {
  const n = l.filter((r) => r.atencao).length;
  return `${l.length} regras. ${n ? `${n} ${n === 1 ? 'pede' : 'pedem'} atenção.` : 'Todas em dia.'}`;
}
// Ao revogar, o banco devolve a vigência à versão que terminou na véspera desta.
export const anterior = (r, l) => r.versoes.find((v) => v.id !== l.id && v.status === 'vigente' && v.vigencia_fim && dias(v.vigencia_fim, l.vigencia_inicio) === 1);
// O início precisa vir depois da versão vigente mais nova: ela termina na véspera.
export function inicioMinimo(r) {
  const v = r.versoes.filter((l) => l.status === 'vigente').map((l) => l.vigencia_inicio).sort().at(-1);
  if (!v) return '';
  const d = new Date(`${v}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
