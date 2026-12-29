// VERSÃO: v1.0.0 (28/12/2026)
// Regras da comparação de planos e perfis. Módulo puro, com testes.
export const SEM = 9999; // o catálogo usa este número como "sem limite" em algumas funções; nas outras, é vazio
const NOMES = { essencial: 'Essencial', patrimonio: 'Patrimônio', plus: 'Plus', Premium: 'Premium', essencial_ampliado: 'Essencial Ampliado',
  patrimonio_ampliado: 'Patrimônio Ampliado', plus_ampliado: 'Plus Ampliado', premium_ampliado: 'Premium Ampliado', gestao_master: 'Gestão master',
  admin: 'Administrador', operador: 'Operador', consulta: 'Consulta', master: 'Equipe Raiz (master)', master_plataforma: 'Equipe Raiz (plataforma)' };
const VENDA = ['essencial', 'patrimonio', 'plus', 'Premium'];
const AMPLIADOS = ['essencial_ampliado', 'patrimonio_ampliado', 'plus_ampliado', 'premium_ampliado'];
const DA_EMPRESA = ['admin', 'operador', 'consulta'];

// O primeiro tema que serve fica com a função. Função nova sempre cai em algum.
export const TEMAS = [['Limites de uso', (f) => f.temLimite], ['Avisos automáticos', (f) => f.codigo.startsWith('alertar.')],
  ['Patrimônio', (f) => /^(ativos|imoveis|status|planta|veiculo|cofre\.(ativos|subativos))/.test(f.codigo)],
  ['Itens de controle', (f) => /^cofre\.(controles|ocorrencias|alertas|seguro|configuracao)/.test(f.codigo)], ['Documentos', (f) => /^(cofre|documentos)\./.test(f.codigo)],
  ['Programas e ciclos', (f) => /^(programas|ciclos)/.test(f.codigo)], ['Família', (f) => f.codigo.startsWith('familia')], ['Agro e pecuária', (f) => /^(pecuaria|agro|campo)/.test(f.codigo)],
  ['Contratos e minutas', (f) => /^(contratos|minutas)/.test(f.area)], ['Cobrança e recebimentos', (f) => f.area === 'mensal'],
  ['Financeiro', (f) => /^(financeiro|conciliacao|repasses|saidas|entradas)/.test(f.area)], ['Fiscal', (f) => f.area === 'fiscal'], ['Relatórios', (f) => f.area === 'relatorios'],
  ['Comercial', (f) => /^(comercial|vitrine)/.test(f.area)], ['Agenda', (f) => f.area === 'agenda'], ['Investimentos', (f) => f.area === 'investimentos'],
  ['Pessoas e empresa', (f) => /^(pessoas|partes|empresa|autenticar)/.test(f.area)], ['Raiz IA e robô', (f) => /^(ia|robo|bot)/.test(f.codigo) || f.area === 'ia_whatsapp'],
  ['Equipe Raiz e sistema', () => true]];
export const NOMES_TEMAS = TEMAS.map((t) => t[0]);

export function montar(d) {
  const colunas = {};
  for (const p of d.planos) colunas[p.codigo] = { id: p.codigo, nome: NOMES[p.codigo] || p.nome, plano: true, usam: p.empresas, pode: true };
  // os perfis da equipe Raiz só se comparam: desligar algo ali poderia trancar a própria equipe
  for (const p of d.perfis) colunas[p.codigo] = { id: p.codigo, nome: NOMES[p.codigo] || p.codigo, plano: false, usam: p.pessoas, pode: p.escopo === 'empresa' };
  const existe = (l) => l.filter((c) => colunas[c]);
  const novos = (teste, menos) => Object.values(colunas).filter((c) => teste(c) && !menos.includes(c.id)).map((c) => c.id).sort((a, b) => colunas[a].nome.localeCompare(colunas[b].nome, 'pt-BR'));
  const grupos = [['Planos à venda', existe(VENDA)], ['Planos ampliados', existe(AMPLIADOS)], ['Perfis', [...existe(DA_EMPRESA), ...novos((c) => !c.plano && c.pode, DA_EMPRESA)]],
    ['Outros planos', novos((c) => c.plano, [...VENDA, ...AMPLIADOS])], ['Perfis da equipe Raiz', novos((c) => !c.plano && !c.pode, [])]].filter((g) => g[1].length);
  const funcoes = d.funcoes.map((f) => {
    const x = { ...f, area: f.area || '', perfis: new Set(f.perfis), temLimite: Object.values(f.planos).some((p) => p.lim !== null) };
    x.semValor = Object.values(f.planos).some((p) => p.lim === SEM) ? SEM : null;
    x.tema = TEMAS.find((t) => t[1](x))[0];
    return x;
  });
  return { colunas, grupos, ordem: grupos.flatMap((g) => g[1]), funcoes, porCodigo: new Map(funcoes.map((f) => [f.codigo, f])), categorias: d.categorias };
}

const DESLIGADO = { on: false, lim: null, av: null, cat: null, ups: null };
export const original = (col, f) => (col.plano ? (f.planos[col.id] ? { on: true, ...f.planos[col.id] } : DESLIGADO) : { ...DESLIGADO, on: f.perfis.has(col.id) });
export const semLimite = (x) => x.lim === null || x.lim === SEM;
export const mesmo = (a, b) => a.on === b.on && (!a.on || ['lim', 'av', 'cat', 'ups'].every((k) => (a[k] ?? null) === (b[k] ?? null)));
export const invalido = (x) => x.on && x.av !== null && (semLimite(x) || x.av > x.lim);

// Ligar de volta algo que estava ligado recupera os valores de antes.
export const alternar = (x, orig) => (x.on ? { ...x, on: false } : orig.on ? { ...orig } : { ...x, on: true });

// O que foi digitado no limite. Zero desliga; vazio tira o limite; número leva o aviso junto, na mesma proporção.
export function novoLimite(x, digitado, semValor) {
  const n = String(digitado).replace(/\D/g, '');
  if (n === '') return { ...x, lim: semValor, av: null };
  if (Number(n) === 0) return { ...x, on: false };
  const lim = Math.min(Number(n), 2000000000);
  const av = x.av === null || semLimite(x) ? null : Math.max(1, Math.round((lim * x.av) / x.lim));
  return { ...x, lim, av };
}

const numero = (n) => n.toLocaleString('pt-BR');
export const unidade = (f) => (f.codigo === 'storage.usar' ? ' MB' : '');
export function texto(x, f) {
  if (!x.on) return 'Desligado';
  if (!f.temLimite || (semLimite(x) && x.av === null && !f.temLimite)) return 'Ligado';
  return semLimite(x) ? 'Sem limite' : `${numero(x.lim)}${unidade(f)}${x.av ? `, avisa em ${numero(x.av)}` : ''}`;
}

// Plano se compara com plano pelo limite; com perfil, só por ligado ou desligado.
export function difere(f, colunas, estado) {
  const l = colunas.map((c) => [c, estado(c, f)]);
  const vistos = new Set(l.filter(([c]) => c.plano).map(([, x]) => (!x.on ? 'off' : semLimite(x) ? 'sem' : x.lim)));
  return new Set(l.map(([, x]) => x.on)).size > 1 || vistos.size > 1;
}

// Função que algum plano entrega e nenhum perfil de empresa pode usar, ou que não está em plano nenhum. Fica de fora o que não depende
// de perfil: aviso automático, contagem do robô, registro técnico e o que é só da equipe Raiz.
export function conferir(f) {
  if (/^(nav|ajuda|feedback|robo)\./.test(f.codigo) || f.tema === 'Equipe Raiz e sistema') return false;
  if (!Object.keys(f.planos).length) return true;
  return !f.codigo.startsWith('alertar.') && !DA_EMPRESA.some((p) => f.perfis.has(p));
}

// Estes dois limites saem do catálogo direto para outros lugares.
export const alerta = (col, f) => (!col.plano ? '' : f.codigo === 'cofre.ativos.criar' ? 'Este limite também entra na conta do preço e no que o site mostra.'
  : f.codigo === 'contratos.criar' ? 'Este limite também aparece no site.' : '');

export const chamada = (col, f, x) => (col.plano
  ? ['fn_plano_funcionalidade_definir', { p_plano: col.id, p_funcionalidade: f.codigo, p_ativo: x.on, p_limite: x.on ? x.lim : null, p_limite_aviso: x.on ? x.av : null, p_categoria: x.on ? x.cat : null, p_plano_sugerido: x.on ? x.ups ?? '' : null }]
  : ['fn_definir_perfil_funcionalidade', { p_perfil_codigo: col.id, p_funcionalidade_codigo: f.codigo, p_ativo: x.on }]);
