// VERSÃO: v1.0.0 (30/12/2026)
// Regras puras dos catálogos: o que muda, o que está travado e quem é atingido.
export const PARTES = { ramos: 'Ramos', tipos: 'Tipos de bem', usos: 'Usos', documentos: 'Documentos', alteracoes: 'Alterações' };
export const SITUACOES = [['ativo', 'Ativo'], ['em_breve', 'Em breve'], ['planejado', 'Planejado']];
export const ACORDOS = { nenhum: 'sem acordo', contrato: 'por contrato', reserva: 'por reserva', safra: 'por safra', lote: 'por lote' };
export const CATEGORIAS = [['imovel_predial', 'Imóvel construído'], ['imovel_territorial', 'Terra e terreno'], ['agro', 'Agro'], ['pecuaria', 'Pecuária'], ['maquina', 'Máquina'], ['veiculo', 'Veículo'],
  ['embarcacao', 'Embarcação'], ['aeronave', 'Aeronave'], ['bem_valor', 'Bem de valor'], ['vida', 'Pessoa e pet'], ['outro', 'Outro']];
export const TITULARES = [['ativo', 'Bem'], ['pessoa', 'Pessoa'], ['empresa', 'Empresa'], ['contrato', 'Contrato']];
export const nomeSituacao = (s) => SITUACOES.find(([k]) => k === s)?.[1] || s;

const nada = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const igual = (a, b) => (nada(a) && nada(b)) || (Array.isArray(a) && Array.isArray(b) ? [...a].sort().join('|') === [...b].sort().join('|') : a === b);

// Só o que mudou vai ao banco: o que a tela não mostra continua como está.
export const mudancas = (campos, antes, novo) => Object.fromEntries(campos.filter((c) => c.k in novo && !igual(antes[c.k], novo[c.k])).map((c) => [c.k, novo[c.k]]));

export function mostrar(campo, v) {
  if (nada(v)) return campo.t === 'bool' ? 'não' : 'nada';
  if (campo.t === 'bool') return v ? 'sim' : 'não';
  const nome = (x) => campo.op?.find(([k]) => k === x)?.[1] ?? x;
  return Array.isArray(v) ? v.map(nome).join(', ') : String(nome(v));
}
export const descrever = (campos, antes, m) => campos.filter((c) => c.k in m).map((c) => `${c.rot}: ${mostrar(c, antes[c.k])} → ${mostrar(c, m[c.k])}`);

// Número inteiro, vazio é "sem valor". Undefined quer dizer que não deu para ler.
export const lerInteiro = (t) => (t.trim() === '' ? null : /^\d{1,4}$/.test(t.trim()) ? Number(t.trim()) : undefined);
export const lerLista = (t) => [...new Set(t.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))];
export const codigoDe = (nome) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export function montar(p) {
  const tipos = new Map(p.tipos.map((t) => [t.codigo, t]));
  const usos = new Map(p.usos.map((u) => [u.codigo, { ...u, tipos: {} }]));
  for (const [uso, tipo, u, r] of p.ligacoes) if (usos.has(uso)) usos.get(uso).tipos[tipo] = { uso: u, repouso: r };
  const ramos = new Map(p.ramos.map((r) => [r.codigo, r]));
  return { ...p, tipos, usos, ramos, documentos: new Map(p.documentos.map((d) => [d.codigo, d])) };
}
export const serveEm = (t, ramo) => t.ramo === ramo || t.ramos_extra.includes(ramo);
export const tiposDoRamo = (c, ramo) => [...c.tipos.values()].filter((t) => !ramo || serveEm(t, ramo));
export const usosDoRamo = (c, ramo) => [...c.usos.values()].filter((u) => !ramo || u.ramo === ramo);
export const usosDoTipo = (c, tipo) => [...c.usos.values()].filter((u) => u.universal || u.tipos[tipo]);

// Uso × tipo passa por quatro estados: não vale, uso, repouso, os dois.
const VAZIO = { uso: false, repouso: false };
export const estadoUso = (u, tipo) => u.tipos[tipo] ?? VAZIO;
export const proximo = ({ uso, repouso }) => (!uso && !repouso ? { uso: true, repouso: false } : uso && !repouso ? { uso: false, repouso: true } : !uso ? { uso: true, repouso: true } : { ...VAZIO });
export const nomeEstado = ({ uso, repouso }) => (uso && repouso ? 'Uso e repouso' : uso ? 'Uso' : repouso ? 'Repouso' : 'Não vale');
export const mesmoEstado = (a, b) => a.uso === b.uso && a.repouso === b.repouso;

// A mesma trava do banco, dita antes: o banco confere de novo ao gravar.
export function travaRamo(t, ramo) {
  const n = t.por_ramo[ramo] || 0;
  return t.ramos_extra.includes(ramo) && n ? `${t.nome} tem ${n} ${n === 1 ? 'bem' : 'bens'} neste ramo. Não dá para tirar.` : '';
}
export function travaUso(u, t, novo) {
  if (t.modelo_repouso_padrao === u.codigo && !novo.repouso) return `${u.nome} é o repouso padrão de ${t.nome}. Troque o repouso do tipo antes.`;
  const n = u.por_tipo[t.codigo] || 0;
  return n && !novo.uso && !novo.repouso ? `${t.nome} tem ${n} ${n === 1 ? 'bem' : 'bens'} em ${u.nome}. Não dá para tirar.` : '';
}

export const alcance = (x) => (x.bens ? `${x.bens} ${x.bens === 1 ? 'bem' : 'bens'} em ${x.empresas} ${x.empresas === 1 ? 'empresa' : 'empresas'}` : 'nenhum bem hoje');

const ROTULOS = { nome: 'Nome', descricao: 'Descrição', status: 'Situação', ordem: 'Ordem', ramo: 'Ramo principal', ramos_extra: 'Também serve em', segmento: 'Grupo', modelo_repouso_padrao: 'Repouso padrão', aceita_subativos: 'Tem partes dentro',
  pode_ser_subativo: 'Pode ser parte de outro', exemplo_nome: 'Exemplo de nome', ativo: 'Ativo', tipos: 'Vale em', sinonimos: 'Sinônimos', como_reconhecer: 'Como reconhecer', categoria_codigo: 'Espécie', titular_escopo: 'De quem é',
  antecedencia_padrao_dias: 'Dias de aviso', gera_controle_padrao: 'Cria controle sozinho', unidade_singular: 'Um bem se chama', unidade_plural: 'Vários bens se chamam', nome_subativo_singular: 'Uma parte se chama', nome_subativo_plural: 'Várias partes se chamam', soma_valor: 'Soma valor' };
const PARTE_DE = { ativo_ramos: 'ramos', ativo_tipos: 'tipos', operacao_modelos: 'usos', cofre_controle_subtipos: 'documentos', cofre_categorias: 'documentos', cofre_subtipo_aplicabilidade: 'documentos' };

// Uma linha do registro vira frase, com o antes e o depois.
export function alteracao(c, { em, quem, detalhe: d }) {
  const parte = PARTE_DE[d.catalogo];
  const aplica = d.catalogo === 'cofre_subtipo_aplicabilidade';
  const chave = aplica ? d.chave.slice(0, d.chave.lastIndexOf('.')) : d.chave;
  const nome = c[parte]?.get(chave)?.nome || c.especies.find((e) => e.codigo === chave)?.nome || chave;
  const diz = (k, v) => {
    if (nada(v)) return 'nada';
    if (typeof v === 'boolean') return v ? 'sim' : 'não';
    if (k === 'ramo' || k === 'ramos_extra') return [v].flat().map((x) => c.ramos.get(x)?.nome || x).join(', ');
    if (k === 'status') return nomeSituacao(v);
    if (k === 'modelo_repouso_padrao') return c.usos.get(v)?.nome || v;
    return Array.isArray(v) ? v.join(', ') : String(v);
  };
  let linhas;
  if (aplica) {
    const onde = CATEGORIAS.find(([k]) => k === d.chave.slice(d.chave.lastIndexOf('.') + 1))?.[1] || d.chave.slice(d.chave.lastIndexOf('.') + 1);
    linhas = [`${d.mudou.ativo?.para === false ? 'Deixou de valer em' : 'Passou a valer em'} ${onde}`];
  } else if (d.novo) linhas = ['Criado'];
  else {
    linhas = Object.entries(d.mudou || {}).filter(([k]) => ROTULOS[k]).flatMap(([k, { de, para }]) => {
      if (k !== 'tipos') return [`${ROTULOS[k]}: ${diz(k, de)} → ${diz(k, para)}`];
      return [...new Set([...Object.keys(de || {}), ...Object.keys(para || {})])].filter((t) => de?.[t] !== para?.[t]).map((t) => `${c.tipos.get(t)?.nome || t}: ${de?.[t] || 'não valia'} → ${para?.[t] || 'não vale'}`);
    });
    if (!linhas.length) linhas = ['Outros campos'];
  }
  return { em, quem: quem || 'Pelo Claude', parte, nome, linhas };
}

// "Onde vale": cada categoria é uma linha própria no banco. Religa a que já existe em vez de criar outra.
export function pedidosOnde(doc, id, novas) {
  const pedidos = [];
  const hoje = new Map((doc?.onde || []).map((o) => [o.valor, o]));
  for (const [valor, o] of hoje) if (o.ativo !== novas.includes(valor)) pedidos.push({ id: o.id, ativo: !o.ativo });
  for (const valor of novas) if (!hoje.has(valor)) pedidos.push({ subtipo_id: id, escopo_tipo: 'categoria', escopo_valor: valor });
  return pedidos;
}
