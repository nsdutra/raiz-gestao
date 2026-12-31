// VERSÃO: v1.18.0 (30/12/2026)
// Única porta para o banco. Leitura e gravação têm listas fechadas e separadas.
// A chave abaixo é pública por desenho: quem protege os dados são as travas do banco.
const URL_BANCO = 'https://oduwpttbbemypiypjsux.supabase.co';
const CHAVE_PUBLICA = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kdXdwdHRiYmVteXBpeXBqc3V4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODEyOTcsImV4cCI6MjEwMDg1NzI5N30.9-cu1CV1wPbo5UH1G2eAsWqsvS54AWNuQZOlifc9a7w';

export const cliente = window.supabase.createClient(URL_BANCO, CHAVE_PUBLICA);

// Lista fechada: função fora daqui não é chamada, mesmo por engano.
const LEITURAS = new Set([
  'fn_cockpit_atencao', 'fn_ia_saude_painel', 'fn_empresas_em_limite', 'fn_saude_erros_agrupados',
  'fn_adocao_pessoas', 'fn_atividade_detalhe', 'fn_empresas_painel', 'fn_links_antigos',
  'fn_funcoes_mais_usadas_app', 'fn_lista_pessoas', 'fn_planos_perfis_painel', 'fn_regras_painel', 'fn_plataforma_painel',
  'fn_ramos_da_empresa', 'fn_uso_empresa_cotas', 'fn_convites_pessoais_listar', 'fn_pessoa_avisos_painel', 'fn_config_email_automatico_obter', 'fn_vendas_painel', 'fn_catalogos_painel', 'fn_comercial_funil_whatsapp',
]);

// Leituras que já existiam para o app e o robô e vivem no esquema público.
const LEITURAS_PUBLICAS = new Set(['fn_demandas_listar', 'fn_demanda_detalhe', 'fn_suporte_painel', 'fn_empresa_temas_listar', 'fn_gestao_pagamentos_pendentes_v2', 'fn_gestao_pagamentos_recebidos']);

export async function ler(funcao, parametros = {}) {
  const publica = LEITURAS_PUBLICAS.has(funcao);
  if (!publica && !LEITURAS.has(funcao)) throw new Error(`Função não liberada no console: ${funcao}`);
  const { data, error } = await cliente.schema(publica ? 'public' : 'gestao').rpc(funcao, parametros);
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Regras fiscais: valores públicos da lei, com leitura liberada pelo banco a quem tem login.
export async function lerRegrasFiscais() {
  const { data, error } = await cliente.from('fiscal_parametros').select('*');
  if (error) throw new Error(error.message);
  return data;
}

// Função de gravação e o esquema onde ela vive. Todas conferem o master e registram quem fez.
const GRAVACOES = {
  fn_gestao_licenca_ajustar: 'public', fn_apagar_empresa_completa: 'public', fn_empresa_teste_definir: 'gestao',
  fn_massa_matriz_definir: 'gestao', fn_empresa_criar: 'gestao', fn_empresa_copiar: 'gestao', fn_link_antigo_trocar: 'gestao',
  fn_pessoa_login_ajustar: 'gestao', fn_plano_funcionalidade_definir: 'gestao', fn_definir_perfil_funcionalidade: 'gestao',
  fn_ramo_licenca_definir: 'gestao', fn_convite_pessoal_criar: 'gestao',
  fn_empresa_tema_alertas_definir: 'public', fn_rotina_empresa_ligar: 'public', fn_rotina_empresa_desligar: 'public',
  fn_comunicacoes_proativas_definir: 'gestao', fn_pessoa_comunicacoes_definir: 'gestao', fn_pessoa_alertas_ramos_definir: 'gestao',
  fn_catalogo_ramo_salvar: 'gestao', fn_catalogo_uso_salvar: 'gestao', fn_cofre_tipo_ativo_upsert: 'public', fn_cofre_catalogo_upsert: 'public', fn_cofre_aplicabilidade_upsert: 'public',
  fn_oferta_definir: 'gestao', fn_gestao_pagamento_confirmar: 'public', fn_gestao_pagamento_recusar: 'public',
  fn_regra_definir: 'gestao', fn_fiscal_parametro_versionar: 'gestao', fn_fiscal_parametro_status: 'gestao', fn_ia_limite_definir: 'gestao', fn_plataforma_vencimento_salvar: 'gestao',
  fn_demanda_criar: 'public', fn_demanda_atualizar: 'public', fn_demanda_responder: 'public', fn_demanda_encerrar: 'public', fn_demanda_reabrir: 'public', fn_demanda_teste_tratar: 'public',
};

export async function gravar(funcao, parametros) {
  if (!Object.hasOwn(GRAVACOES, funcao)) throw new Error(`Gravação não liberada no console: ${funcao}`);
  const { data, error } = await cliente.schema(GRAVACOES[funcao]).rpc(funcao, parametros);
  if (error) throw new Error(error.message);
  return data;
}

// Abre o comprovante por um link que vale 5 minutos. A aba nasce antes da espera, senão o celular bloqueia.
export async function abrirComprovante(caminho) {
  const aba = window.open('', '_blank');
  const { data, error } = await cliente.storage.from('cofre-documentos').createSignedUrl(caminho, 300);
  if (error || !data?.signedUrl || !aba) { aba?.close(); throw new Error(error?.message || 'O navegador bloqueou a nova aba.'); }
  aba.opener = null;
  aba.location = data.signedUrl;
}

// Manda agora, no WhatsApp da pessoa, o convite do resumo de avisos. O robô confere o master e devolve o motivo quando não envia.
export async function enviarResumo(pessoa_id) {
  const { data, error } = await cliente.functions.invoke('diario-eventos', { body: { modo: 'consolidado_teste', pessoa_id } });
  const r = data ?? await error?.context?.json?.().catch(() => null);
  if (!r?.ok) throw new Error(r?.motivo || error?.message || 'O robô não respondeu.');
  return r;
}

// Arquivos e logins da empresa já excluída.
export async function apagarArquivos(cliente_id) {
  const { data, error } = await cliente.functions.invoke('gestao-apagar-arquivos-empresa', { body: { cliente_id } });
  const erro = error?.message || data?.erro || (data?.falhas?.length ? data.falhas.join('; ') : '');
  if (erro) throw new Error(erro);
  return data;
}

// Arquivos da empresa copiada: cada um vai para a pasta da empresa nova. Devolve quantos falharam.
export async function copiarArquivos(lista) {
  let falhas = 0;
  for (const x of lista) {
    const { error } = await cliente.storage.from(x.bucket).copy(x.de, x.para);
    if (error) falhas += 1;
  }
  return falhas;
}

// Links antigos param de abrir quando o arquivo muda de lugar. Só apaga o antigo depois que o cadastro aponta para o novo.
export async function trocarLinksAntigos(lista, aoAndar) {
  const pasta = cliente.storage.from('contratos-documentos');
  let falhas = 0;
  for (const [i, x] of lista.entries()) {
    aoAndar(i + 1);
    try {
      const { error } = await pasta.copy(x.de, x.para);
      if (error && !/exist/i.test(error.message)) throw error;
      await gravar('fn_link_antigo_trocar', { p_de: x.de });
      const { data, error: e2 } = await pasta.remove([x.de]);
      if (e2 || !data?.length) throw e2 || new Error('O arquivo antigo não foi apagado.');
    } catch { falhas += 1; }
  }
  return falhas;
}

export async function entrar(email, password) {
  const { error } = await cliente.auth.signInWithPassword({ email, password });
  if (error) {
    if (/invalid login/i.test(error.message)) throw new Error('E-mail ou senha não conferem.');
    if (/rate limit|too many/i.test(error.message)) throw new Error('Muitas tentativas. Espere alguns minutos.');
    throw new Error('Não foi possível entrar. Verifique a conexão e tente de novo.');
  }
}

// O mesmo e-mail do "Esqueci a senha": o link abre o app, onde a pessoa cria a senha nova.
export async function enviarLinkDeSenha(email) {
  const { error } = await cliente.auth.resetPasswordForEmail(email, { redirectTo: 'https://app.raizpatrimonio.com.br/' });
  if (error) throw new Error(/rate limit|too many|security purposes/i.test(error.message) ? 'Muitos envios seguidos. Espere alguns minutos.' : `Não consegui enviar o e-mail. ${error.message}`);
}

// "local": sai só deste navegador. O padrão derrubaria também o app no celular.
export const sair = () => cliente.auth.signOut({ scope: 'local' });

// Quem decide é o banco (fn_sou_master); a tela só obedece.
export async function quemSou() {
  const { data: { session } } = await cliente.auth.getSession();
  if (!session) return null;
  const { data: master, error } = await cliente.rpc('fn_sou_master');
  if (error) throw new Error('Não consegui confirmar seu acesso. Tente de novo.');
  if (!master) return { liberado: false };
  const { data: linhas, error: e2 } = await cliente.from('pessoas').select('id, nome').eq('user_id', session.user.id);
  if (e2) throw new Error('Não consegui ler seu cadastro. Tente de novo.');
  return { liberado: true, id: session.user.id, cadastros: linhas };
}
