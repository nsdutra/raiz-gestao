// ============================================================================
// js/telas/empresas.js — Raiz Gestão
// Versão: 0.30.0 · 29/11/2026
//
// v0.30.0 (29/11/2026, sessão 20261129-0829-avisos-entrega, demanda 9ebcc7f2; ficha aprovada pelo Nicola 29/11 08:29) — Adoção mostra
// se a pessoa VIU os avisos do Raiz: por pessoa, avisos enviados · entregues · lidos · respondidos (respondeu ou tocou num botão
// em até 24h) · falhas, e a data do último lido (gestao.fn_avisos_entrega, chamada junto com a fn_adocao_pessoas). "Lido" só
// chega de quem deixa a confirmação de leitura ligada no WhatsApp; vale para os avisos a partir de 29/11.
// Versão anterior: v0.29.0
//
// v0.29.0 (23/11/2026, sessão 20261123-1348-lead-ramos, demanda 2be7ea1c; FICHA_LEAD_RAMOS_ROBO_RAIZ v1.2.0, de acordo do Nicola
// 23/11 20:23) — Links de convite: os tipos novos do banco (robo → WhatsApp do robô com o código R-<token>; familia → landing
// /familia/?c=<token>), gerados pelo link do lead, aparecem na lista com o endereço certo em vez do /amigos. O seletor não muda.
// Versão anterior: v0.28.0
//
// v0.28.0 (11/11/2026, sessão 20261111-0820-levantamento-gestao, demanda 5bd5b826; de acordo do Nicola 11/11 08:20) — Links de
// convite: tipo novo "Levantamento (antes da reunião)" no seletor (gestao.fn_convite_pessoal_criar aceita 'levantamento',
// migration levantamento_convite_tipo_v1). O link gerado e o "Copiar link" seguem o tipo: levantamento abre
// raizpatrimonio.com.br/levantamento/?c=<token>; amigo continua em /amigos?c=<token>.
// Versão anterior: v0.27.0
//
// v0.27.0 (04/11/2026, sessão 20261104-2301-bot-convite, demanda 8db4cd5f; de acordo do Nicola 04/11 23:01) — Links de
// convite: cada link mostra a situação (Ativo ou Expirado, calculada pelo banco), o telefone quando o link veio do bot e,
// ao tocar nos acessos, a data e a hora de cada um (gestao.fn_convites_pessoais_listar → telefone, situacao, acessos_em).
// "Digite o nome do convidado" sai do alert() e vai para o status da própria tela.
// Versão anterior: v0.26.0
//
// v0.26.0 (19/10/2026, sessão 20261018-2336-usos-lotes, fatia 9b, demanda 1ee2e3be; de acordo do Nicola 18/10 23:36 —
// FICHA_FATIA9B_LICENCA_POR_RAMO_RAIZ) — a ficha da empresa ganha a seção "Ramos": uma linha por ramo do catálogo com a
// situação (ligado pela licença do ramo, incluído com Imóveis ou desligado), a validade, quantos ativos a empresa tem no
// ramo e a última mudança. Ligar (com validade opcional; sem data acompanha Imóveis) e Desligar (com motivo) chamam
// gestao.fn_ramo_licenca_definir; a leitura é gestao.fn_ramos_da_empresa. Desligar não apaga nada: só a lente do ramo some
// do app (D9b-4).
// Versão anterior: v0.25.0
//
// v0.25.0 (19/10/2026 — demanda 91a30125, sessão 20261018-2344-temas; FICHA_ROTINAS_E_ALERTAS_POR_TEMA_RAIZ v1.0.0, de acordo do
// Nicola 18/10 23:44) — ficha da empresa ganha "Rotinas e alertas": por tema, o liga/desliga dos alertas da empresa
// (fn_empresa_tema_alertas_definir) e as rotinas do tema (fn_rotina_empresa_ligar/_desligar — as mesmas do app, que agora
// aceitam o master). Temas fora do plano aparecem apagados.
// Versão anterior: v0.24.0
//
// v0.24.0 (02/10/2026, sessão 20261002-1329-adocao-atividade, plano aprovado
// pelo Nicola) — Adoção passa a contar app + bot: cada pessoa mostra dias no
// app, dias no bot, dias ativos no total (app OU bot), ações no app, mensagens
// ao bot e envios do bot (gestao.fn_adocao_pessoas — substitui
// fn_empresas_adocao nesta tela). Tocar numa pessoa abre "Atividade por dia"
// (gestao.fn_atividade_pessoa_dias): login, ações, bot, envios e mensagens do
// app por dia; tocar num dia abre a linha do tempo daquele dia
// (gestao.fn_atividade_pessoa_dia), para ver por exemplo "recebeu o alerta às
// 8h, entrou no app às 9h e abriu Contratos".
//
// Versão anterior: v0.23.0
//
// v0.23.0 (02/10/2026, mesma sessão, pedido do Nicola) — apagar empresa apaga
// também os LOGINS das pessoas dela (só quem não tem outra empresa e não é
// operador), para o cliente poder se cadastrar de novo com o mesmo e-mail. O
// resumo mostra quantos logins saem; a Edge Function (1.1.0) é chamada sempre
// (antes só quando havia arquivo) e a mensagem final informa arquivos e logins.
// Texto do card volta a dizer que os acessos são apagados.
//
// Versão anterior: v0.22.0
//
// v0.22.0 (02/10/2026, sessão 20261001-2317-apagar-empresa, demandas b80d33db
// e 32ac8ed9 — pedido do Nicola: "é pra apagar tudo mesmo, documento fiscal e
// documento físico") — "Apagar empresa e acessos" volta a funcionar com
// empresa usada. Antes a RPC recusava empresa com ativo/contrato/documento/
// controle ("Limpe os dados primeiro", e esse caminho já não existia). Agora:
// (1) simula (fn_apagar_empresa_completa com p_simular) e mostra o que vai
// sumir; (2) mantém nome digitado + confirmações; (3) apaga tudo no banco
// (inclusive notas fiscais e fechamentos); (4) chama a Edge Function
// gestao-apagar-arquivos-empresa 1.0.0, que apaga os arquivos de verdade no
// armazenamento (só de empresa que já não existe). Texto do card corrigido: o
// login da pessoa não é apagado, só o vínculo com esta empresa. MATRIZ,
// Albuquerque (demo) e Rumo são recusadas pelo banco.
//
// v0.21.0 (30/09/2026, achado do Nicola ao testar a v0.20.0) — 2 ajustes:
//   1) "Links de convite" sai da sub-aba Adoção e vira sub-aba própria
//      (ED_ABAS ganha 'convites'), com seu próprio filtro de Empresa —
//      Adoção volta a ser só o que já era (login/uso).
//   2) BUG achado no teste: fn_convite_pessoal_criar gravava auth.uid()
//      em links_vitrine.criado_por, que é FK pra pessoas(id) — master
//      não é pessoa de empresa nenhuma, violava a FK ("Erro ao gerar").
//      Corrigido no banco (migration links_vitrine_convite_pessoal_v1_
//      fix_criado_por, antes deste arquivo): convite do master deixa
//      criado_por nulo e grava o operador em escopo.gerado_por_operador;
//      fn_convites_pessoais_listar junta os dois (pessoa OU operador)
//      pra "gerado por" continuar funcionando. Sem coluna nova.
//
// v0.20.0 (30/09/2026, demanda 0e45ead9, de acordo do Nicola em chat) —
// sub-aba Adoção ganha bloco "Links de convite": gerar (nome + tipo,
// hoje só "amigo") e listar (empresa, gerado por, criado em, expira,
// acessos) os convites pessoais usados pela landing /amigos (?c=<token>,
// substituindo ?para=Nome — token/nome não ficam mais na URL). Reusa o
// filtro de Empresa que a Adoção já tinha. Banco: gestao.fn_convite_
// pessoal_criar/gestao.fn_convites_pessoais_listar (só master), sobre
// links_vitrine generalizada (migration links_vitrine_convite_pessoal_v1
// — cliente_id agora aceita nulo, coluna acessos nova). Sem função ou
// tela nova fora dessas duas.
//
// v0.19.0 (27/09/2026, demanda a33b18fd) — achado numa sessão de
// dependência: ficha de empresa com licença VENCIDA mostrava "Este plano
// não tem cota com limite" no bloco Uso & Consumo — falso, o plano tem
// limite. Causa raiz: gestao.fn_uso_empresa_cotas() (por trás de
// fn_funcionalidades_liberadas) só considera licença ATIVA e não vencida;
// com a licença vencida ela volta 0 linhas, sem erro (eCotas fica null),
// então o texto genérico de "sem cota" sempre vencia — o motor está certo
// (licença vencida não dá direito a cota), só o TEXTO confundia vencida
// com ilimitada. Agora distingue os 2 casos usando f.licenca_status/
// f.data_expiracao (já vinham na ficha, sem RPC nova): licença vencida ou
// não-ativa mostra "Licença expirada em DD/MM — sem direito a cota" em
// vez do texto de plano sem limite.
//
// v0.18.0 (19/09/2026, rodada 11) — Nicola: "no menu empresa, devo
// conseguir alterar o plano da empresa, nao apenas a data" + "no campo
// nova expiracao, devo poder deixar em branco (sem expiracao)".
//   - Troca de plano: "Licenças da empresa" (edAbrirLicencas) ganhou um
//     select "Plano" por linha, com só os planos ATIVOS do MESMO módulo
//     da licença (edSalvarLicenca manda pro banco mesmo sem mudança — é
//     no-op, sem efeito colateral). gestao.fn_definir_licenca (v0.14.0)
//     já existia no banco mas nunca foi chamada por código nenhum (grepei
//     o repo inteiro) e não serve pra este caso — hardcoda módulo
//     'imoveis' e opera pela licença ATIVA do cliente, não por ID de
//     licença específico (quebraria clientes com licença 'imoveis' E
//     'gestao'). Em vez disso, estendi fn_gestao_licenca_ajustar (que já
//     edita por p_licenca_id, a mesma linha que a tela mostra) com
//     p_novo_plano_codigo — valida no banco que o plano existe, está
//     ativo e é do MESMO módulo da licença.
//   - Limpar expiração: o campo de data já mandava null quando vazio
//     (`.value || null`, sem mudança nenhuma aqui) — o bug era 100% no
//     banco: fn_gestao_licenca_ajustar tratava p_nova_expiracao=null como
//     "não mexer" (nunca como "apagar"), então não existia NENHUM jeito
//     de limpar uma data já preenchida. Novo p_limpar_expiracao (boolean)
//     — edSalvarLicenca manda `data === null` nele, então "campo vazio"
//     sempre significa "sem expiração" pro usuário, ponto final.
//   - Achado de passagem (QUA-01): fn_gestao_licenca_ajustar estava com
//     EXECUTE liberado pra PUBLIC (então `anon` também) desde antes desta
//     sessão — mesma classe do achado de segurança da rodada 9. Corrigido
//     junto (só authenticated agora), só nesta função (não é varredura
//     completa do banco).
//
// v0.17.0 (18/09/2026, rodada 9) — Nicola: "o contador de espaco no cofre
// tb esta estranho. parece nao bater." — NÃO era bug de cálculo: os bytes
// reais conferem (metadata->>'size' correto, 12 arquivos ~65KB pro cliente
// de teste), mas fn_uso_funcionalidade() arredonda pra MB INTEIRO (é o que
// serve de gate contra o limite do plano) — 0,06MB virava "0 MB", igual a
// "vazio". Ficha agora troca só a EXIBIÇÃO da cota 'bytes' pelo valor exato
// de gestao.fn_storage_resumo() (nova — 2 casas decimais + contagem de
// arquivos), sem mexer na cota em si (que segue MB inteiro, correta pro
// gate). Também: banner no topo de "Uso & Consumo" quando a empresa está no
// limite ou perto do limite de QUALQUER cota — pedido junto na mesma
// mensagem ("sinalize que tem empresas em algum limite de uso de
// licenca"); a versão cross-tenant (Cockpit, lista de empresas em risco)
// está em cockpit.js v1.2.0 (gestao.fn_empresas_em_limite, nova).
//
// v0.16.0 (18/09/2026, rodada 7) — pedido explícito do Nicola, aba Adoção:
// "deve mostrar tb a quantidade de uso por funcionalidades mediante os
// filtros da tela". Nova seção "Uso por funcionalidade" (2 colunas, App/
// Bot) abaixo da lista de dias ativos por pessoa — mesmos 3 filtros já
// existentes (empresa/pessoa/período), via gestao.fn_empresas_adocao_
// funcionalidades() nova (mesma convenção de filtro/período-aberto de
// fn_empresas_adocao, junta as 2 fontes que a ficha já usa separadas —
// log_acessos pro App, ia_eventos_log pro Bot — sob um canal='app'|'bot').
// edCarregarAdocao() passou a buscar os 2 RPCs em paralelo
// (Promise.all) e edRenderFuncionalidadesAdocao() nova faz o render.
//
// v0.15.0 (bc9df144, item 9, 17/09/2026) — ficha ganha "Ações
// administrativas": "Apagar Empresa e Acessos" migrou do App
// (app-dev/apagarEmpresaCompleta()) pra cá, ver edApagarEmpresaCompleta()
// mais abaixo. "Importar Carga Inicial" e "Limpar Sistema desta Empresa"
// NÃO migraram — foram eliminadas do App sem substituto (decisão do
// Nicola, 17/09: dependiam de saveAll()/estado em memória do App e uma
// delas já estava quebrada em produção contra o modelo atual; reconstrução
// fica pra demanda 2fb2153a).
//
// v0.13.0 (09/09/2026) — ficha vira TELA (era o único modal do módulo) e o
// lápis de licença passa a abrir Licenças da empresa (ativa + histórico,
// adiar data, status, motivo). edAbrirTrocarPlano() não existia: o clique
// no lápis não fazia nada desde que a ficha foi escrita.
//
// v0.14.0 (07/09/2026) — "Trocar plano" na ficha da empresa (fn_definir_
// licenca, nova): agora dá pra criar/atribuir a licença de um cliente 100%
// pelo app (ex.: atrelar um plano novo — Premium — a um cliente específico),
// sem precisar de SQL manual.
//
// v0.13.0 (07/09/2026) — pedidos do Nicola após a v0.16.0:
//   - Ficha › Uso & Consumo mostrava "0 / ∞" e "0 ações": fn_uso_empresa_resumo
//     lia licencas.limite_imoveis/limite_contratos (colunas que não existem
//     mais) e quebrava. Agora: fn_uso_empresa_cotas (nova) lista TODAS as
//     cotas do plano (ativos, contratos, controles, IA, MB) com usado ×
//     limite contados como app e bot contam; fn_uso_empresa_resumo recriada
//     só com os totais 30d.
//   - Adoção agrupada por empresa, em ordem de adoção.
//
// v0.12.0 (07/09/2026) — E.6 (revisão pós-fatia 8): alerta de WhatsApp
// repetido no topo da lista de empresas (gestao.fn_telefones_duplicados,
// nova). Vermelho = mesmo número em 2 pessoas da MESMA empresa (o bot
// resolve pela primeira que acha — caso Nick × Nicola); cinza recolhido =
// mesma pessoa em 2 empresas (esperado; o bot pergunta qual).
//
// v0.11.0:
//   - Lista de empresas passou a mostrar quantidade de pessoas cadastradas
//     (gestao.fn_lista_empresas() ganhou qtd_pessoas — requer
//     gestao_fase6_empresas_pessoas_adocao_v1.sql).
//   - NOVA 2ª sub-aba "Adoção": em quantos dias (dentro do período) cada
//     pessoa entrou pelo menos 1 vez — gestao.fn_empresas_adocao(), padrão
//     de período = últimos 30 dias. Filtra por período/empresa/pessoa,
//     mesmo padrão de filtro de nav.js (gestaoFiltroPeriodoHtml/
//     gestaoLerFiltroPeriodo) usado em Comercial/Saúde.
//
// v0.7.0: ficha ganhou seção "Uso & Consumo" (gestao.fn_uso_empresa_resumo/
// _top_app/_top_bot) — consumo real de imóveis/contratos vs. limite, ações
// mais usadas no app e no bot, com ícone de informação explicando que só
// imóveis/contratos têm contador de uso implementado hoje.
//
// v0.6.0: lista de empresas (gestao.fn_lista_empresas()) com busca
// client-side e ficha executiva (gestao.fn_ficha_empresa()) num modal
// simples. "Entrar nesta empresa" fica marcado como pendente — depende de
// decisão ainda em aberto na arquitetura (mecanismo de troca de empresa
// do master, seção 8 do MODULO_GESTAO_ESTRATEGIA_ARQUITETURA.md) e não é
// implementado nesta rodada pra não inventar contrato de navegação novo
// sem essa decisão fechada.
// ============================================================================

let empresasCache = [];
let edPessoasCache = [];

const ED_ABAS = [
    { id: 'lista', label: 'Empresas', init: () => edMudarSubAba('lista') },
    { id: 'adocao', label: 'Adoção', init: () => edMudarSubAba('adocao') },
    { id: 'convites', label: 'Links de convite', init: () => edMudarSubAba('convites') }
];

async function telaEmpresasInit() {
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_lista_empresas');
    if (error) { gestaoErro(error.message); return; }
    empresasCache = data || [];

    const area = document.getElementById('area-conteudo');
    area.innerHTML = `
        <div class="flex gap-2 mb-4 border-b overflow-x-auto" style="border-color:var(--line)">
            ${ED_ABAS.map(a => `<button onclick="edMudarSubAba('${a.id}')" id="ed-tab-${a.id}" class="pm-subaba px-3.5 py-2 text-xs font-bold whitespace-nowrap">${a.label}</button>`).join('')}
        </div>
        <div id="ed-conteudo" class="min-w-0"></div>
        <div id="empresas-modal" class="hidden"></div>
    `;
    edMudarSubAba('lista');
}

function edMudarSubAba(nome) {
    document.querySelectorAll('[id^="ed-tab-"]').forEach(b => {
        b.style.color = 'var(--sage)';
        b.style.borderBottom = 'none';
    });
    const ativa = document.getElementById('ed-tab-' + nome);
    if (ativa) { ativa.style.color = 'var(--pine)'; ativa.style.borderBottom = '3px solid var(--brass)'; }

    if (nome === 'lista') edRenderListaEmpresas();
    else if (nome === 'adocao') edRenderAdocao();
    else if (nome === 'convites') edRenderConvites();
}

// ----------------------------------------------------------------------------
// Sub-aba "Empresas" — lista com busca (lógica de busca sem mudança).
// ----------------------------------------------------------------------------
function edRenderListaEmpresas() {
    const el = document.getElementById('ed-conteudo');
    el.innerHTML = `
        <input type="text" id="empresas-busca" placeholder="Buscar empresa, cidade..."
            oninput="empresasRenderLista()"
            class="w-full p-3 border-2 rounded-xl text-sm mb-4" style="border-color:var(--line)">
        <div id="empresas-telefones-dup" class="mb-3"></div>
        <div id="empresas-lista" class="space-y-2"></div>
    `;
    empresasRenderLista();
    edRenderTelefonesDuplicados();
}

// ----------------------------------------------------------------------------
// v0.12.0 (E.6) — mesmo WhatsApp em mais de uma pessoa. Caso real: Nick ×
// Nicola na Eita — o bot resolve pela primeira que acha, então a pessoa
// errada "atende". gestao.fn_telefones_duplicados() (migration 07/09,
// master-only) devolve os números repetidos; aqui separo o que é grave
// (mesma empresa: o bot escolhe às cegas) do que é só informação (a mesma
// pessoa em 2 empresas: o bot já pergunta "qual empresa?").
// ----------------------------------------------------------------------------
async function edRenderTelefonesDuplicados() {
    const el = document.getElementById('empresas-telefones-dup'); if (!el) return;
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_telefones_duplicados');
    if (error) { el.innerHTML = `<p class="text-[11px]" style="color:var(--danger)">Telefones duplicados: ${pmEsc(error.message)}</p>`; return; }
    const porTel = {};
    (data || []).forEach(r => (porTel[r.whatsapp] = porTel[r.whatsapp] || []).push(r));
    const graves = Object.entries(porTel).filter(([, ps]) => ps.some(p => p.mesma_empresa));
    const leves = Object.entries(porTel).filter(([, ps]) => !ps.some(p => p.mesma_empresa));
    if (!graves.length && !leves.length) { el.innerHTML = ''; return; }
    const fmtTel = (t) => t.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '+55 ($1) $2-$3');
    const linha = (tel, ps) => `<div class="text-[11px] py-1" style="color:var(--ink)"><b>${fmtTel(tel)}</b> → ${ps.map(p => `${pmEsc(p.nome)} <span style="color:var(--sage)">(${pmEsc(p.perfil || '—')} · ${pmEsc(p.nome_empresa)})</span>`).join(' · ')}</div>`;
    el.innerHTML = `
        ${graves.length ? `<div class="p-3 rounded-xl mb-2" style="background:var(--danger-bg)"><p class="text-xs font-bold" style="color:var(--danger)">⚠️ ${graves.length} número(s) em duas pessoas da MESMA empresa — o bot atende pela primeira que achar</p>${graves.map(([t, ps]) => linha(t, ps)).join('')}<p class="text-[10px] mt-1" style="color:var(--sage)">Corrija no app da empresa (⚙️ › Pessoas): cada pessoa com o próprio WhatsApp.</p></div>` : ''}
        ${leves.length ? `<details class="p-3 rounded-xl" style="background:var(--paper)"><summary class="text-xs cursor-pointer" style="color:var(--sage)">${leves.length} número(s) em mais de uma empresa (normal — o bot pergunta a empresa)</summary>${leves.map(([t, ps]) => linha(t, ps)).join('')}</details>` : ''}`;
}

function empresasRenderLista() {
    const termo = (document.getElementById('empresas-busca').value || '').toLowerCase();
    const lista = empresasCache.filter(e =>
        !termo || (e.nome_empresa || '').toLowerCase().includes(termo) || (e.cidade || '').toLowerCase().includes(termo));

    document.getElementById('empresas-lista').innerHTML = lista.map(e => {
        const statusCor = e.licenca_status === 'ativo' ? 'var(--success)' : 'var(--danger)';
        const statusBg = e.licenca_status === 'ativo' ? 'var(--success-bg)' : 'var(--danger-bg)';
        const ultimoAcesso = e.ultimo_acesso ? new Date(e.ultimo_acesso).toLocaleDateString('pt-BR') : 'Nunca acessou';
        return `
            <button onclick="empresasAbrirFicha('${e.cliente_id}')"
                class="w-full flex items-center justify-between p-3 rounded-xl border-2 text-left" style="border-color:var(--line);background:#fff">
                <div class="min-w-0 flex-1 pr-3">
                    <p class="text-sm font-bold truncate" style="color:var(--ink)">${e.nome_empresa}</p>
                    <p class="text-xs truncate" style="color:var(--sage)">${e.cidade || '—'}${e.uf ? '/' + e.uf : ''} · plano ${e.plano_codigo || '—'} · ${e.qtd_pessoas ?? 0} pessoa${e.qtd_pessoas == 1 ? '' : 's'} · último acesso: ${ultimoAcesso}</p>
                </div>
                <div class="flex items-center gap-2 flex-none">
                    <span class="text-[10px] font-bold px-2 py-1 rounded-full" style="background:${statusBg};color:${statusCor}">${e.licenca_status || 'sem licença'}</span>
                    <span class="text-xs" style="color:var(--sage)">${e.uso_30d} ações/30d</span>
                </div>
            </button>
        `;
    }).join('') || `<p class="text-sm text-center py-8" style="color:var(--sage)">Nenhuma empresa encontrada.</p>`;
}

// ----------------------------------------------------------------------------
// Sub-aba "Adoção" (NOVA v0.11.0) — em quantos dias do período cada pessoa
// entrou pelo menos 1 vez. Barra reaproveita gestaoBarra() com
// máximo=dias_periodo, então o preenchimento da barra já é a taxa de
// adoção (dias ativos / dias do período), sem precisar de mais um cálculo
// na tela.
// ----------------------------------------------------------------------------
async function edRenderAdocao() {
    const el = document.getElementById('ed-conteudo');
    el.innerHTML = `<p class="text-sm" style="color:var(--sage)">Carregando...</p>`;

    if (edPessoasCache.length === 0) {
        const { data, error } = await dbAuth.schema('gestao').rpc('fn_lista_pessoas');
        if (error) { el.innerHTML = `<p class="text-sm" style="color:var(--danger)">Erro: ${error.message}</p>`; return; }
        edPessoasCache = data || [];
    }

    el.innerHTML = `
        <div class="flex flex-wrap gap-2 mb-5 items-end">
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Empresa</span>
                <select id="ed-ad-filtro-empresa" onchange="edAdMudarEmpresa()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                    <option value="">Todas as empresas</option>
                    ${empresasCache.map(e => `<option value="${e.cliente_id}">${pmEsc(e.nome_empresa)}</option>`).join('')}
                </select>
            </label>
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Pessoa</span>
                <select id="ed-ad-filtro-pessoa" onchange="edCarregarAdocao()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line);min-width:160px">
                    <option value="">Todas as pessoas</option>
                    ${edPessoasCache.map(p => `<option value="${p.pessoa_id}" data-cliente="${p.cliente_id}">${pmEsc(p.nome)} · ${pmEsc(p.nome_empresa)}</option>`).join('')}
                </select>
            </label>
            ${gestaoFiltroPeriodoHtml('ed-ad', 30)}
            <button onclick="edCarregarAdocao()" class="text-xs font-bold px-3 py-2 rounded-lg text-white" style="background:var(--pine)">Aplicar</button>
        </div>
        <p class="text-[11px] mb-3" style="color:var(--sage)">Barra = dias ativos (usou o app <b>ou</b> falou com o bot) dividido pelos dias do período. Toque numa pessoa para ver a atividade dia a dia.</p>
        <div id="ed-ad-atividade" class="hidden mb-4"></div>
        <div id="ed-ad-lista" class="space-y-2"></div>

        <div class="mt-6 pt-4 border-t" style="border-color:var(--line)">
            <h4 class="text-sm font-extrabold mb-1" style="color:var(--ink)">Uso por funcionalidade</h4>
            <p class="text-[11px] mb-3" style="color:var(--sage)">Mesmos filtros acima (empresa/pessoa/período). App = log_acessos; Bot = ia_eventos_log.</p>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <p class="text-[10px] font-bold uppercase mb-2" style="color:var(--sage)">App</p>
                    <div id="ed-ad-func-app" class="space-y-2"></div>
                </div>
                <div>
                    <p class="text-[10px] font-bold uppercase mb-2" style="color:var(--sage)">Bot</p>
                    <div id="ed-ad-func-bot" class="space-y-2"></div>
                </div>
            </div>
        </div>
    `;

    edCarregarAdocao();
}

function edAdMudarEmpresa() {
    const clienteId = document.getElementById('ed-ad-filtro-empresa').value;
    const selPessoa = document.getElementById('ed-ad-filtro-pessoa');
    const atual = selPessoa.value;
    const opcoes = edPessoasCache.filter(p => !clienteId || p.cliente_id === clienteId);
    selPessoa.innerHTML = `<option value="">Todas as pessoas</option>` +
        opcoes.map(p => `<option value="${p.pessoa_id}" data-cliente="${p.cliente_id}">${pmEsc(p.nome)} · ${pmEsc(p.nome_empresa)}</option>`).join('');
    if (opcoes.some(p => p.pessoa_id === atual)) selPessoa.value = atual;
    edCarregarAdocao();
}

async function edCarregarAdocao() {
    const el = document.getElementById('ed-ad-lista');
    if (!el) return;
    el.innerHTML = `<p class="text-sm" style="color:var(--sage)">Carregando...</p>`;
    const elAppFunc = document.getElementById('ed-ad-func-app');
    const elBotFunc = document.getElementById('ed-ad-func-bot');
    if (elAppFunc) elAppFunc.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando...</p>`;
    if (elBotFunc) elBotFunc.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando...</p>`;

    const { inicio, fim } = gestaoLerFiltroPeriodo('ed-ad');
    const clienteId = document.getElementById('ed-ad-filtro-empresa').value || null;
    const pessoaId = document.getElementById('ed-ad-filtro-pessoa').value || null;

    // v0.27.0 (pedido explícito, 18/09/2026: "deve mostrar tb a quantidade
    // de uso por funcionalidades mediante os filtros da tela") — mesmos
    // filtros de fn_empresas_adocao, mesma chamada em paralelo.
    const [{ data, error }, { data: dataFunc, error: eFunc }, { data: dataAvisos }] = await Promise.all([
        dbAuth.schema('gestao').rpc('fn_adocao_pessoas', {
            p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId
        }),
        dbAuth.schema('gestao').rpc('fn_empresas_adocao_funcionalidades', {
            p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId
        }),
        // v0.30.0 (9ebcc7f2) — situação de entrega de cada aviso do período
        dbAuth.schema('gestao').rpc('fn_avisos_entrega', {
            p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId
        }),
    ]);
    const avisosPorPessoa = edAvisosPorPessoa(dataAvisos || []);
    edRenderFuncionalidadesAdocao(dataFunc, eFunc);
    if (error) { el.innerHTML = `<p class="text-sm" style="color:var(--danger)">Erro: ${error.message}</p>`; return; }

    const linhas = data || [];
    // v0.13.0 — agrupado por EMPRESA, em ordem de adoção (empresa com mais
    // dias ativos somados primeiro; dentro dela, pessoa mais ativa primeiro).
    const porEmp = new Map();
    linhas.forEach(p => { if (!porEmp.has(p.cliente_id)) porEmp.set(p.cliente_id, { nome: p.nome_empresa, pessoas: [] }); porEmp.get(p.cliente_id).pessoas.push(p); });
    const grupos = Array.from(porEmp.values()).map(g => ({ ...g, total: g.pessoas.reduce((s, p) => s + (p.dias_ativos || 0), 0), ativos: g.pessoas.filter(p => p.dias_ativos > 0).length }))
        .sort((a, b) => b.total - a.total || b.ativos - a.ativos || a.nome.localeCompare(b.nome));
    el.innerHTML = grupos.map(g => `
        <div class="rounded-2xl border-2 p-3" style="border-color:var(--line);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <b class="text-sm" style="color:var(--ink)">${pmEsc(g.nome)}</b>
                <span class="text-[11px]" style="color:var(--sage)">${g.ativos}/${g.pessoas.length} pessoa(s) ativa(s) · ${g.total} dia(s)-pessoa</span>
            </div>
            <div class="space-y-2">
            ${g.pessoas.sort((a, b) => b.dias_ativos - a.dias_ativos).map(p => {
                // dias_periodo vem NULL quando um dos lados do período está em
                // aberto — a barra usa o próprio dias_ativos como teto.
                const dias = p.dias_periodo;
                const maximo = dias || Math.max(1, p.dias_ativos);
                const fmt = d => d ? new Date(d).toLocaleDateString('pt-BR') : 'nunca';
                const nomeJs = JSON.stringify(p.pessoa_nome || '').replace(/"/g, '&quot;');
                return `<div class="rounded-xl p-2 cursor-pointer hover:bg-gray-50" onclick="edAbrirAtividade('${p.pessoa_id}', ${nomeJs})">
                    ${gestaoBarra(pmEsc(p.pessoa_nome), p.dias_ativos, maximo,
                        (v) => dias ? `${v}/${dias} dia(s) ativo(s)` : `${v} dia(s) ativo(s)`)}
                    <p class="text-[11px] mt-1" style="color:var(--sage)">App ${p.dias_app} dia(s) · ${p.acoes_app} ação(ões) · último login ${fmt(p.ultimo_login)}
                        &nbsp;|&nbsp; Bot ${p.dias_bot} dia(s) · ${p.msgs_bot} mensagem(ns) · último ${fmt(p.ultimo_bot)} · ${p.envios_bot} envio(s) do bot</p>
                    ${edAvisosLinha(avisosPorPessoa.get(p.pessoa_id), fmt)}
                </div>`;
            }).join('')}
            </div>
        </div>`).join('') || `<p class="text-sm text-center py-8" style="color:var(--sage)">Nenhuma pessoa encontrada pro filtro selecionado.</p>`;
}

// v0.30.0 (9ebcc7f2) — avisos do Raiz por pessoa: enviados, entregues, lidos, respondidos, falhas, último lido.
function edAvisosPorPessoa(avisos) {
    const m = new Map();
    for (const a of avisos) {
        if (!a.pessoa_id) continue;
        const t = m.get(a.pessoa_id) || { total: 0, rastreados: 0, entregues: 0, lidos: 0, respondidos: 0, falhas: 0, ultimoLido: null };
        t.total++;
        if (a.situacao !== 'sem_registro') t.rastreados++;
        if (a.situacao === 'entregue' || a.situacao === 'lido') t.entregues++;
        if (a.situacao === 'lido') t.lidos++;
        if (a.respondeu) t.respondidos++;
        if (a.situacao === 'falhou') t.falhas++;
        if (a.lido_em && (!t.ultimoLido || a.lido_em > t.ultimoLido)) t.ultimoLido = a.lido_em;
        m.set(a.pessoa_id, t);
    }
    return m;
}
function edAvisosLinha(t, fmt) {
    if (!t || !t.total) return '';
    const rastr = t.rastreados ? ` · ${t.entregues} entregue(s) · ${t.lidos} lido(s) · ${t.respondidos} respondido(s)` +
        (t.falhas ? ` · <b style="color:var(--danger)">${t.falhas} falha(s)</b>` : '') + ` · último lido ${fmt(t.ultimoLido)}` : '';
    const antigos = t.total - t.rastreados;
    return `<p class="text-[11px]" style="color:var(--sage)">Avisos do Raiz: ${t.total} enviado(s)${rastr}${antigos ? ` · ${antigos} sem registro de entrega (antes de 29/11)` : ''}</p>`;
}

// v0.24.0 — Atividade por dia de uma pessoa (app + bot + mensagens do app).
const ED_ORIGEM_ROTULO = {
    app_login: 'Entrou no app', app: 'Ação no app', app_ia: 'IA no app',
    bot: 'Mensagem ao bot', bot_envio: 'Bot enviou', comunicacao: 'Mensagem do app'
};
let edAtividadePessoa = null;

async function edAbrirAtividade(pessoaId, nome) {
    const el = document.getElementById('ed-ad-atividade');
    if (!el) return;
    edAtividadePessoa = { id: pessoaId, nome };
    el.classList.remove('hidden');
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando atividade de ${pmEsc(nome)}...</p>`;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const { inicio, fim } = gestaoLerFiltroPeriodo('ed-ad');
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_atividade_pessoa_dias', {
        p_pessoa_id: pessoaId, p_data_inicio: inicio, p_data_fim: fim
    });
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro: ${pmEsc(error.message)}</p>`; return; }
    const dias = data || [];
    const hora = d => d ? new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    const celula = (v) => `<td class="p-2 text-center">${v ? `<b>${v}</b>` : '<span style="color:var(--line)">·</span>'}</td>`;
    el.innerHTML = `
        <div class="rounded-2xl border-2 p-3" style="border-color:var(--pine);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <b class="text-sm" style="color:var(--ink)">Atividade por dia · ${pmEsc(nome)}</b>
                <button onclick="edFecharAtividade()" class="text-xs font-bold px-2 py-1 rounded-lg border-2" style="border-color:var(--line)">Fechar</button>
            </div>
            ${dias.length ? `
            <div class="overflow-x-auto">
            <table class="w-full text-xs">
                <thead><tr style="color:var(--sage)" class="text-[10px] uppercase">
                    <th class="p-2 text-left">Dia</th><th class="p-2">Logins app</th><th class="p-2">Ações app</th>
                    <th class="p-2">Msgs ao bot</th><th class="p-2">Envios do bot</th><th class="p-2">Msgs do app vistas</th>
                    <th class="p-2">Concluídas</th><th class="p-2 text-left">Das … às</th>
                </tr></thead>
                <tbody>
                ${dias.map(d => `<tr class="border-t cursor-pointer hover:bg-gray-50" style="border-color:var(--line)" onclick="edAbrirDia('${d.dia}')">
                    <td class="p-2 font-bold">${new Date(d.dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</td>
                    ${celula(d.logins_app)}${celula(d.acoes_app)}${celula(d.msgs_bot)}${celula(d.envios_bot)}
                    ${celula(d.comunicacoes_exibidas)}${celula(d.comunicacoes_concluidas)}
                    <td class="p-2" style="color:var(--sage)">${hora(d.primeiro_evento)}–${hora(d.ultimo_evento)}</td>
                </tr>`).join('')}
                </tbody>
            </table>
            </div>
            <p class="text-[11px] mt-2" style="color:var(--sage)">Toque num dia para ver a linha do tempo. Envios do bot = alertas, pedidos e cobranças que o bot mandou. Se a pessoa viu, aparece em Bot › mensagens (desde 29/11).</p>
            ` : `<p class="text-xs py-4 text-center" style="color:var(--sage)">Nenhuma atividade no período.</p>`}
            <div id="ed-ad-dia" class="mt-3"></div>
        </div>`;
}

function edFecharAtividade() {
    const el = document.getElementById('ed-ad-atividade');
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    edAtividadePessoa = null;
}

async function edAbrirDia(dia) {
    const el = document.getElementById('ed-ad-dia');
    if (!el || !edAtividadePessoa) return;
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando ${new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR')}...</p>`;
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_atividade_pessoa_dia', { p_pessoa_id: edAtividadePessoa.id, p_dia: dia });
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro: ${pmEsc(error.message)}</p>`; return; }
    const ev = data || [];
    const cor = { app_login: 'var(--pine)', app: 'var(--pine)', app_ia: 'var(--brass)', bot: 'var(--info)', bot_envio: 'var(--warn, #b7791f)', comunicacao: 'var(--sage)' };
    el.innerHTML = `
        <div class="border-t pt-3" style="border-color:var(--line)">
            <b class="text-xs" style="color:var(--ink)">Linha do tempo · ${new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}</b>
            <div class="mt-2 space-y-1 max-h-96 overflow-y-auto">
            ${ev.map(e => `<div class="flex gap-2 text-xs">
                <span class="flex-none w-12" style="color:var(--sage)">${new Date(e.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                <span class="flex-none w-28 font-bold" style="color:${cor[e.origem] || 'var(--ink)'}">${ED_ORIGEM_ROTULO[e.origem] || pmEsc(e.origem)}</span>
                <span class="min-w-0" style="color:var(--ink)">${pmEsc(e.item || '')}${e.detalhe ? ` <span style="color:var(--sage)">· ${pmEsc(e.detalhe)}</span>` : ''}</span>
            </div>`).join('') || `<p class="text-xs" style="color:var(--sage)">Sem eventos neste dia.</p>`}
            </div>
        </div>`;
}

// v0.20.0 — bloco "Links de convite" da aba Adoção. gestao.fn_convites_
// pessoais_listar/fn_convite_pessoal_criar (só master), sobre a
// links_vitrine generalizada. URL final é raizpatrimonio.com.br/amigos?c=
// <token> — quem lê o token é fn_convite_pessoal_ler (pública), na
// própria página, não aqui.
// v0.21.0 — sub-aba própria "Links de convite" (era bloco dentro da
// Adoção). Filtro de Empresa próprio (ed-conv-filtro-empresa) — não
// reaproveita mais o da Adoção, que não existe quando esta aba está
// aberta.
function edRenderConvites() {
    const el = document.getElementById('ed-conteudo');
    el.innerHTML = `
        <div class="flex flex-wrap gap-2 mb-5 items-end">
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Empresa</span>
                <select id="ed-conv-filtro-empresa" onchange="edCarregarConvites()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                    <option value="">Todas as empresas</option>
                    ${empresasCache.map(e => `<option value="${e.cliente_id}">${pmEsc(e.nome_empresa)}</option>`).join('')}
                </select>
            </label>
        </div>
        <p class="text-[11px] mb-3" style="color:var(--sage)">Convite pessoal (ex.: soft launch "amigos") — "Todas as empresas" inclui os convites pré-cadastro, sem empresa ainda.</p>
        <div class="rounded-2xl border-2 p-4 mb-5" style="border-color:var(--line);background:#fff">
            <h4 class="text-sm font-extrabold mb-3" style="color:var(--ink)">Gerar novo link</h4>
            <div class="flex flex-wrap gap-2 items-end">
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Nome do convidado</span>
                    <input id="ed-conv-nome" type="text" placeholder="Ex.: Claudia" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                </label>
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Tipo</span>
                    <select id="ed-conv-tipo" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                        <option value="amigo">Amigo (pré-cadastro)</option>
                        <option value="levantamento">Levantamento (antes da reunião)</option>
                    </select>
                </label>
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Validade (dias, opcional)</span>
                    <input id="ed-conv-dias" type="number" min="1" placeholder="sem validade" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line);width:120px">
                </label>
                <button id="ed-conv-gerar-btn" onclick="edGerarConvite()" class="text-xs font-bold px-3 py-2 rounded-lg text-white" style="background:var(--pine)">Gerar link</button>
            </div>
            <p id="ed-conv-status" class="text-[11px] mt-2" style="color:var(--pine)"></p>
        </div>
        <div id="ed-ad-convites-lista" class="space-y-2"></div>
    `;
    edCarregarConvites();
}

async function edCarregarConvites() {
    const el = document.getElementById('ed-ad-convites-lista');
    if (!el) return;
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando...</p>`;
    const clienteId = document.getElementById('ed-conv-filtro-empresa').value || null;
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_convites_pessoais_listar', { p_cliente_id: clienteId });
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro: ${error.message}</p>`; return; }
    const linhas = data || [];
    el.innerHTML = linhas.map((c, i) => {
        const criado = new Date(c.criado_em).toLocaleDateString('pt-BR');
        const expira = c.data_expiracao ? new Date(c.data_expiracao).toLocaleDateString('pt-BR') : 'sem validade';
        const link = edLinkConvite(c.tipo, c.token);
        const ativo = c.situacao !== 'expirado';
        const selo = ativo
            ? `<span class="text-[10px] font-bold px-2 py-1 rounded-full" style="background:var(--sprout-bg);color:var(--pine)">Ativo</span>`
            : `<span class="text-[10px] font-bold px-2 py-1 rounded-full" style="background:var(--paper);color:var(--sage)">Expirado</span>`;
        const tel = c.telefone ? ' · ' + edFormatarTelefone(c.telefone) : '';
        const acessos = Array.isArray(c.acessos_em) ? c.acessos_em.slice().reverse() : [];
        const lista = acessos.length
            ? acessos.map(a => `<li>${new Date(a).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</li>`).join('')
            : `<li>${c.acessos ? 'Acessos anteriores a 04/11/2026 não têm data e hora guardadas.' : 'Nenhum acesso ainda.'}</li>`;
        return `
            <div class="rounded-xl border-2 p-3" style="border-color:var(--line);background:#fff">
                <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0 flex-1">
                        <p class="text-sm font-bold truncate" style="color:var(--ink)">${pmEsc(c.nome_convidado || '—')}<span class="text-[11px] font-normal" style="color:var(--sage)">${pmEsc(tel)}</span> <span class="text-[10px] font-normal" style="color:var(--sage)">· ${pmEsc(c.tipo || '—')}</span></p>
                        <p class="text-[11px] truncate" style="color:var(--sage)">${c.nome_empresa ? pmEsc(c.nome_empresa) + ' · ' : 'pré-cadastro · '}gerado por ${pmEsc(c.criado_por_nome || '—')} · ${criado} · expira ${expira}</p>
                    </div>
                    <div class="flex items-center gap-2 flex-none">
                        ${selo}
                        <button onclick="edAlternarAcessosConvite(${i})" class="text-[10px] font-bold px-2 py-1 rounded-full" style="background:var(--paper);color:var(--pine)">${c.acessos} acesso${c.acessos === 1 ? '' : 's'} ▾</button>
                        <button onclick="edCopiarLinkConvite('${link}')" class="text-[11px] font-bold px-2 py-1.5 rounded-lg" style="background:var(--sprout-bg);color:var(--pine)">Copiar link</button>
                    </div>
                </div>
                <ul id="ed-conv-acessos-${i}" class="hidden mt-2 pt-2 border-t text-[11px] space-y-0.5" style="border-color:var(--line);color:var(--ink)">${lista}</ul>
            </div>`;
    }).join('') || `<p class="text-sm text-center py-6" style="color:var(--sage)">Nenhum convite gerado ainda.</p>`;
}

function edAlternarAcessosConvite(i) {
    document.getElementById('ed-conv-acessos-' + i)?.classList.toggle('hidden');
}

// 5511987654321 → +55 (11) 98765-4321; o que não tiver esse formato volta como veio
function edFormatarTelefone(t) {
    const m = String(t).match(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `+${m[1]} (${m[2]}) ${m[3]}-${m[4]}` : String(t);
}

// v0.28.0 — o endereço segue o tipo do convite (o token é o mesmo formato nos dois)
function edLinkConvite(tipo, token) {
    // mesmos endereços da public.fn_lead_convite_gerar; unificar no banco com a "Compartilhar" (dem 8cf999ac)
    if (tipo === 'robo') return 'https://wa.me/5511978950609?text=Oi!%20Meu%20c%C3%B3digo%20%C3%A9%20R-' + token;
    if (tipo === 'familia') return 'https://raizpatrimonio.com.br/familia/?c=' + token;
    return tipo === 'levantamento'
        ? 'https://raizpatrimonio.com.br/levantamento/?c=' + token
        : 'https://raizpatrimonio.com.br/amigos?c=' + token;
}

function edCopiarLinkConvite(link) {
    const st = document.getElementById('ed-conv-status');
    navigator.clipboard?.writeText(link)
        .then(() => { if (st) st.textContent = 'Link copiado: ' + link; })
        .catch(() => { if (st) st.textContent = link; });
}

async function edGerarConvite() {
    const nome = document.getElementById('ed-conv-nome').value.trim();
    const tipo = document.getElementById('ed-conv-tipo').value;
    const dias = document.getElementById('ed-conv-dias').value.trim();
    const st = document.getElementById('ed-conv-status');
    if (!nome) { if (st) st.textContent = 'Digite o nome do convidado.'; return; }
    const clienteId = document.getElementById('ed-conv-filtro-empresa').value || null;
    const btn = document.getElementById('ed-conv-gerar-btn');
    btn.disabled = true; btn.textContent = 'Gerando...';
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_convite_pessoal_criar', {
        p_nome_convidado: nome, p_tipo: tipo, p_cliente_id: clienteId, p_dias_validade: dias ? Number(dias) : null
    });
    btn.disabled = false; btn.textContent = 'Gerar link';
    if (error) { if (st) st.textContent = 'Erro ao gerar: ' + error.message; return; }
    document.getElementById('ed-conv-nome').value = '';
    document.getElementById('ed-conv-dias').value = '';
    edCopiarLinkConvite(edLinkConvite(tipo, data));
    edCarregarConvites();
}

// v0.27.0 — "Uso por funcionalidade" da aba Ado\u00e7\u00e3o: mesmas 2 colunas
// (App/Bot) que a ficha da empresa já usa (fn_uso_empresa_top_app/
// top_bot), só que sob os filtros da própria aba (período/empresa/pessoa)
// em vez de fixas em "última empresa, últimos 30 dias". Barra relativa ao
// item mais usado de cada coluna (não ao total), pra sempre ter 1 barra
// cheia como referência visual.
function edRenderFuncionalidadesAdocao(dataFunc, eFunc) {
    const elApp = document.getElementById('ed-ad-func-app');
    const elBot = document.getElementById('ed-ad-func-bot');
    if (!elApp || !elBot) return;
    if (eFunc) {
        elApp.innerHTML = elBot.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro: ${pmEsc(eFunc.message)}</p>`;
        return;
    }
    const linhas = dataFunc || [];
    const app = linhas.filter(l => l.canal === 'app').sort((a, b) => b.qtd - a.qtd);
    const bot = linhas.filter(l => l.canal === 'bot').sort((a, b) => b.qtd - a.qtd);
    const render = (lista) => {
        if (!lista.length) return `<p class="text-xs" style="color:var(--sage)">Sem uso no período/filtro selecionado.</p>`;
        const maximo = lista[0].qtd;
        return lista.map(l => gestaoBarra(l.item, l.qtd, maximo)).join('');
    };
    elApp.innerHTML = render(app);
    elBot.innerHTML = render(bot);
}

async function empresasAbrirFicha(clienteId) {
    const [{ data: fichaData, error }, { data: uso, error: eUso }, { data: topApp }, { data: topBot }, { data: cotas, error: eCotas }, { data: storageLinhas }] = await Promise.all([
        dbAuth.schema('gestao').rpc('fn_ficha_empresa', { p_cliente_id: clienteId }),
        dbAuth.schema('gestao').rpc('fn_uso_empresa_resumo', { p_cliente_id: clienteId }),
        dbAuth.schema('gestao').rpc('fn_uso_empresa_top_app', { p_cliente_id: clienteId }),
        dbAuth.schema('gestao').rpc('fn_uso_empresa_top_bot', { p_cliente_id: clienteId }),
        dbAuth.schema('gestao').rpc('fn_uso_empresa_cotas', { p_cliente_id: clienteId }), // v0.13.0 — todas as cotas do plano
        dbAuth.schema('gestao').rpc('fn_storage_resumo', { p_cliente_id: clienteId }) // v0.17.0 — bytes exatos, só pra exibição (ver nota abaixo)
    ]);
    if (error) { alert('Erro ao carregar ficha: ' + error.message); return; }
    const f = (fichaData && fichaData[0]);
    if (!f) { alert('Empresa não encontrada.'); return; }
    const u = (uso && uso[0]) || {};
    if (eUso) console.warn('Uso & Consumo indisponível:', eUso.message);
    const storage = (storageLinhas && storageLinhas[0]) || { arquivos: 0, bytes: 0, mb: 0 };
    const cotaEmLimite = (cotas || []).some(c => c.usado >= c.limite);
    const cotaPertoLimite = !cotaEmLimite && (cotas || []).some(c => c.avisar);

    // v0.13.0 — a ficha vira TELA, no lugar do conteúdo da aba (era um modal
    // sobreposto, único no módulo — todas as outras funções do Gestão são tela).
    const modal = document.getElementById('ed-conteudo');
    document.getElementById('empresas-modal').classList.add('hidden');
    modal.innerHTML = `
        <div>
            <div class="p-0">
                <button onclick="edMudarSubAba('lista')" class="text-xs font-bold mb-3 flex items-center gap-1" style="color:var(--sage)">&larr; Voltar para a lista</button>
                <div class="flex items-start justify-between mb-4">
                    <div>
                        <h3 class="text-lg font-extrabold" style="color:var(--ink)">${f.nome_empresa}</h3>
                        <p class="text-xs" style="color:var(--sage)">${f.cidade || '—'}${f.uf ? '/' + f.uf : ''} · ${f.cnpj || 'sem CNPJ cadastrado'}</p>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3 mb-4">
                    <div class="p-3 rounded-xl" style="background:var(--paper)">
                        <div class="flex items-center justify-between"><p class="text-[10px]" style="color:var(--sage)">Plano</p><button onclick="edAbrirLicencas('${clienteId}')" title="Licenças da empresa" style="color:var(--pine)">${pmIconeEditar()}</button></div>
                        <p class="text-sm font-bold">${f.plano_codigo || '—'}</p>
                    </div>
                    <div class="p-3 rounded-xl" style="background:var(--paper)">
                        <div class="flex items-center justify-between"><p class="text-[10px]" style="color:var(--sage)">Status licença</p><button onclick="edAbrirLicencas('${clienteId}')" title="Ver licenças e adiar data" style="color:var(--pine)">${pmIconeEditar()}</button></div>
                        <p class="text-sm font-bold">${f.licenca_status || '—'}</p>
                    </div>
                    <div class="p-3 rounded-xl" style="background:var(--paper)"><p class="text-[10px]" style="color:var(--sage)">Uso 30d</p><p class="text-sm font-bold">${f.uso_30d} ações</p></div>
                    <div class="p-3 rounded-xl" style="background:var(--paper)"><p class="text-[10px]" style="color:var(--sage)">Nota média feedback (180d)</p><p class="text-sm font-bold">${f.nota_media_feedback ?? 'sem feedback'}</p></div>
                </div>
                <div id="ed-licencas-wrapper" class="hidden mb-4"></div>
                <div id="ed-ramos-wrapper" class="mb-4"></div>
                <p class="text-xs" style="color:var(--sage)">Cliente desde ${f.cliente_desde ? new Date(f.cliente_desde).toLocaleDateString('pt-BR') : '—'} · licença expira em ${f.data_expiracao ? new Date(f.data_expiracao).toLocaleDateString('pt-BR') : 'sem data'}</p>

                <div class="mt-5 pt-4 border-t" style="border-color:var(--line)">
                    <h4 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
                        Uso &amp; Consumo
                        ${gestaoInfoIcone('Cada barra é uma cota do plano da empresa (plano_funcionalidade.limite), contada do jeito que o app e o bot contam (fn_uso_funcionalidade): estoque = o que existe; mensal = eventos do mês; MB = Storage. Âmbar = passou do aviso; vermelho = no limite.')}
                    </h4>
                    ${cotaEmLimite || cotaPertoLimite ? `<div class="text-xs font-bold p-2 rounded-lg mb-3" style="background:${cotaEmLimite ? 'var(--danger-bg)' : 'var(--warning-bg)'};color:${cotaEmLimite ? 'var(--danger)' : 'var(--warning)'}">${cotaEmLimite ? '⛔ Esta empresa está no limite de:' : '⚠️ Esta empresa está perto do limite de:'} ${(cotas || []).filter(c => cotaEmLimite ? c.usado >= c.limite : c.avisar).map(c => pmEsc(c.rotulo)).join(', ')}</div>` : ''}
                    <div class="space-y-2 mb-3">
                        ${(cotas || []).map(c => {
                            // v0.17.0 — cota_tipo 'bytes': fn_uso_funcionalidade() arredonda pra MB
                            // INTEIRO (é o que serve de gate contra o limite do plano); pra EXIBIÇÃO
                            // troco o valor "usado" pela conta exata de fn_storage_resumo (2 casas
                            // decimais) — "0 MB" escondia 12 arquivos reais (achado do Nicola,
                            // "o contador de espaco no cofre tb esta estranho").
                            const usadoExibido = c.cota_tipo === 'bytes' ? storage.mb : c.usado;
                            const unidade = c.cota_tipo === 'bytes' ? ' MB' : '';
                            const sufixo = c.cota_tipo === 'mensal' ? ' no mês' : (c.cota_tipo === 'bytes' ? ` (${storage.arquivos} arquivo(s))` : '');
                            const cor = c.usado >= c.limite ? 'var(--danger)' : (c.avisar ? 'var(--warning)' : 'var(--pine)');
                            return `<div><div class="flex justify-between text-xs"><span style="color:var(--ink)">${pmEsc(c.rotulo)} <span style="color:var(--sage)">· ${c.cota_tipo === 'estoque' ? 'teto' : c.cota_tipo === 'bytes' ? 'MB' : 'mensal'}</span></span><b style="color:${cor}">${usadoExibido}${unidade} / ${c.limite}${unidade}${sufixo}</b></div>
                                <div class="h-2 rounded-full mt-1" style="background:var(--paper)"><div class="h-2 rounded-full" style="width:${Math.min(100, Math.round(100 * c.usado / Math.max(1, c.limite)))}%;background:${cor}"></div></div></div>`;
                        }).join('') || `<p class="text-xs" style="color:var(--sage)">${(() => {
                            if (eCotas) return 'Cotas indisponíveis: ' + pmEsc(eCotas.message);
                            // v0.19.0 (demanda a33b18fd) — cotas vazias sem erro pode ser
                            // "plano sem limite" OU "licença vencida" (fn_uso_empresa_cotas
                            // só considera licença ativa e não vencida) — o motor está
                            // certo, o texto que precisa distinguir os 2 casos.
                            const venceu = f.licenca_status && f.licenca_status !== 'ativo';
                            const dataVenc = f.data_expiracao ? new Date(f.data_expiracao) : null;
                            const jaVenceu = dataVenc && dataVenc < new Date();
                            if (venceu || jaVenceu) {
                                return `Licença ${f.licenca_status === 'ativo' ? 'vencida' : (f.licenca_status || 'vencida')}${dataVenc ? ' em ' + dataVenc.toLocaleDateString('pt-BR') : ''} — sem direito a cota.`;
                            }
                            return 'Este plano não tem cota com limite.';
                        })()}</p>`}
                    </div>
                    <div class="grid grid-cols-2 gap-3 mb-3">
                        <div class="p-2.5 rounded-xl" style="background:var(--paper)"><p class="text-[10px]" style="color:var(--sage)">Ações no app (30d)</p><p class="text-sm font-bold">${u.total_acoes_app_30d ?? 0}</p></div>
                        <div class="p-2.5 rounded-xl" style="background:var(--paper)"><p class="text-[10px]" style="color:var(--sage)">Eventos no bot (30d)</p><p class="text-sm font-bold">${u.total_eventos_bot_30d ?? 0}</p></div>
                    </div>
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">Mais usado — app</p>
                            <div class="space-y-1">
                                ${(topApp || []).slice(0, 5).map(a => `<div class="flex justify-between text-xs"><span class="truncate pr-2" style="color:var(--ink)">${a.acao}</span><b>${a.qtd}</b></div>`).join('') || `<p class="text-xs" style="color:var(--sage)">Sem ações no período.</p>`}
                            </div>
                        </div>
                        <div>
                            <p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">Mais usado — bot</p>
                            <div class="space-y-1">
                                ${(topBot || []).slice(0, 5).map(b => `<div class="flex justify-between text-xs"><span class="truncate pr-2" style="color:var(--ink)">${b.funcionalidade}</span><b>${b.qtd}</b></div>`).join('') || `<p class="text-xs" style="color:var(--sage)">Sem eventos no período.</p>`}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mt-5 pt-4 border-t" style="border-color:var(--line)">
                    <h4 class="text-sm font-extrabold mb-1" style="color:var(--ink)">Rotinas e alertas</h4>
                    <p class="text-[11px] mb-2" style="color:var(--sage)">Alerta desligado some do app, do robô e do convite diário da empresa inteira. É o mesmo que o administrador vê em Minha empresa › Rotinas.</p>
                    <div id="ed-temas"><p class="text-xs" style="color:var(--sage)">Carregando...</p></div>
                </div>

                <p class="text-[11px] mt-4 p-3 rounded-xl" style="background:var(--info-bg);color:var(--info)">
                    "Entrar nesta empresa" segue pendente de decisão de arquitetura (mecanismo de troca de empresa do master) — ver MODULO_GESTAO_ESTRATEGIA_ARQUITETURA.md, seção 8. Licença já é gerenciável aqui (lápis em Plano ou Status licença).
                </p>

                <div class="mt-5 pt-4 border-t" style="border-color:var(--line)">
                    <h4 class="text-sm font-extrabold mb-3" style="color:var(--danger)">Ações administrativas</h4>
                    <div class="p-3 rounded-xl border-2" style="border-color:var(--danger);background:var(--danger-bg)">
                        <p class="text-xs font-bold mb-1" style="color:var(--danger)">Apagar empresa e acessos</p>
                        <p class="text-[11px] mb-2" style="color:var(--ink)">Apaga PERMANENTEMENTE esta empresa com todos os dados (ativos, contratos, financeiro, documentos, notas fiscais) e os arquivos guardados. Os logins das pessoas também são apagados (exceto de quem tem acesso a outra empresa), para poderem se cadastrar de novo com o mesmo e-mail. Não pode ser desfeito.</p>
                        <button onclick="edApagarEmpresaCompleta('${clienteId}')" class="px-3 py-2 rounded-lg text-xs font-bold text-white" style="background:var(--danger)">Apagar empresa e acessos</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    edCarregarTemas(clienteId); // v0.25.0
    edCarregarRamos(clienteId); // v0.26.0 (fatia 9b)
}

// v0.25.0 — Rotinas e alertas por tema (mesmas funções do app).
async function edCarregarTemas(clienteId) {
    const el = document.getElementById('ed-temas');
    if (!el) return;
    const { data, error } = await dbAuth.rpc('fn_empresa_temas_listar', { p_cliente_id: clienteId });
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">${pmEsc(error.message)}</p>`; return; }
    const temas = (data || []).filter(t => t.controle_empresa);
    const btn = (ligado, onclick, rotulo) => `<button onclick="${onclick}" class="text-[11px] font-bold px-2 py-1 rounded-lg border-2" style="border-color:${ligado ? 'var(--pine)' : 'var(--line)'};background:${ligado ? 'var(--pine)' : '#fff'};color:${ligado ? '#fff' : 'var(--sage)'}">${rotulo}</button>`;
    el.innerHTML = temas.map(t => `
        <div class="flex items-start justify-between gap-2 py-2 border-t" style="border-color:var(--line);${t.liberado ? '' : 'opacity:.5'}">
            <div class="min-w-0">
                <p class="text-xs font-bold" style="color:var(--ink)">${pmEsc(t.nome)}${t.liberado ? '' : ' <span class="font-normal" style="color:var(--sage)">· fora do plano</span>'}${t.origem === 'padrao' ? ' <span class="font-normal" style="color:var(--sage)">· padrão</span>' : ''}</p>
                <div class="flex flex-wrap gap-1 mt-1">${(t.rotinas || []).map(r => btn(r.ligada,
                    r.ligada ? `edRotinaDesligar('${clienteId}','${r.item_id}')` : `edRotinaLigar('${clienteId}','${pmEsc(r.codigo)}')`,
                    'Rotina: ' + pmEsc(r.nome) + (r.ligada ? ' ✓' : ''))).join('')}</div>
            </div>
            ${btn(t.alertas_ligados, `edTemaAlertas('${clienteId}','${pmEsc(t.tema)}',${!t.alertas_ligados})`, t.alertas_ligados ? 'Alertas ligados' : 'Alertas desligados')}
        </div>`).join('') || '<p class="text-xs" style="color:var(--sage)">Nenhum tema.</p>';
}
async function edTemaAlertas(clienteId, tema, ligar) {
    const { error } = await dbAuth.rpc('fn_empresa_tema_alertas_definir', { p_cliente_id: clienteId, p_tema: tema, p_ligado: ligar });
    if (error) { alert('Erro: ' + error.message); return; }
    edCarregarTemas(clienteId);
}
async function edRotinaLigar(clienteId, codigo) {
    const { error } = await dbAuth.rpc('fn_rotina_empresa_ligar', { p_cliente_id: clienteId, p_subtipo_codigo: codigo });
    if (error) { alert('Erro: ' + error.message); return; }
    edCarregarTemas(clienteId);
}
async function edRotinaDesligar(clienteId, itemId) {
    if (!confirm('Desligar esta rotina? O controle da empresa para de ser gerado.')) return;
    const { error } = await dbAuth.rpc('fn_rotina_empresa_desligar', { p_item_id: itemId, p_motivo: 'Desligada pelo master no Gestão' });
    if (error) { alert('Erro: ' + error.message); return; }
    edCarregarTemas(clienteId);
}

// v0.15.0 (bc9df144, item 9, 17/09/2026) — "Apagar Empresa e Acessos" MIGROU
// do App (app-dev, apagarEmpresaCompleta()) pra cá. Mesma RPC de sempre
// (fn_apagar_empresa_completa — cerca respeitada, só chamada, nunca
// modificada), agora parametrizada pelo clienteId da ficha em vez dos
// globais implícitos que o App usava (CLIENTE_ID_SUPABASE/CONFIG_CLIENTE).
// A checagem de "imóveis/contratos já limpos" que o App fazia no
// front-end (só um aviso amigável, não uma trava de verdade) SAIU daqui
// de propósito: a RPC já faz a checagem real no banco, e o caminho
// "Limpar Sistema desta Empresa" que aquele aviso mandava rodar antes foi
// ELIMINADO do App nesta mesma sessão (achado técnico: já estava quebrado
// em produção — ver CAN-05 em index.html do App) — apontar pra um
// caminho que não existe mais seria pior que não avisar nada.
async function edApagarEmpresaCompleta(clienteId) {
    const emp = empresasCache.find(e => e.cliente_id === clienteId);
    const nome = emp ? emp.nome_empresa : clienteId;

    // v0.22.0 — 1º simula: o banco diz o que vai sumir (e recusa empresa protegida).
    const { data: sim, error: eSim } = await dbAuth.rpc('fn_apagar_empresa_completa', { p_cliente_id: clienteId, p_simular: true });
    if (eSim) { alert('❌ ' + eSim.message); return; }
    const r = sim || {};
    const resumo = [
        `${r.ativos ?? 0} ativo(s)`, `${r.contratos ?? 0} contrato(s)`, `${r.mensalidades ?? 0} mensalidade(s)`,
        `${r.lancamentos ?? 0} lançamento(s)`, `${r.documentos ?? 0} documento(s)`, `${r.controles ?? 0} controle(s)`,
        `${r.notas_fiscais ?? 0} nota(s) fiscal(is)`, `${r.pessoas ?? 0} pessoa(s)`, `${r.arquivos ?? 0} arquivo(s) guardado(s)`, `${r.logins ?? 0} login(s)`
    ].join(', ');

    if (!confirm(`⚠️ Isso apaga PERMANENTEMENTE a empresa "${nome}" com tudo o que ela tem:\n\n${resumo}.\n\nNão pode ser desfeito. Continuar?`)) return;

    const digitado = prompt(`Para confirmar de vez, digite exatamente o nome da empresa: ${nome}`);
    if (digitado !== nome) { alert('Nome não bateu — nada foi apagado.'); return; }

    if (!confirm('Última confirmação: tem mesmo certeza? A empresa, os dados e os arquivos vão sumir de vez.')) return;

    const { error } = await dbAuth.rpc('fn_apagar_empresa_completa', { p_cliente_id: clienteId, p_simular: false });
    if (error) { alert('❌ Falha ao apagar empresa: ' + error.message); return; }

    // Arquivos e logins: só depois que a empresa sumiu do banco (a Edge Function recusa empresa viva).
    let msgArquivos = '';
    const { data: arq, error: eArq } = await dbAuth.functions.invoke('gestao-apagar-arquivos-empresa', { body: { cliente_id: clienteId } });
    const erroArq = eArq ? eArq.message : (arq && arq.erro) || ((arq && arq.falhas && arq.falhas.length) ? arq.falhas.join('; ') : '');
    msgArquivos = erroArq
        ? `\n\n⚠️ Os dados foram apagados, mas houve falha em arquivos/logins: ${erroArq}`
        : `\n\n${arq.removidos ?? 0} arquivo(s) e ${arq.logins_apagados ?? 0} login(s) apagado(s).`;

    alert('✅ Empresa apagada.' + msgArquivos);
    empresasCache = empresasCache.filter(e => e.cliente_id !== clienteId);
    empresasFecharFicha();
}

function empresasFecharFicha() {
    document.getElementById('empresas-modal').classList.add('hidden');
    document.getElementById('empresas-modal').innerHTML = '';
    edMudarSubAba('lista');
}

// ============================================================================
// RAMOS DA EMPRESA (v0.26.0, fatia 9b) — liga e desliga cada ramo licenciável.
// Leitura: gestao.fn_ramos_da_empresa(p_cliente_id) → [{ramo, nome, ligado,
// origem, editavel, plano, status, data_expiracao, acompanha_imoveis, vencida,
// ativos, ultima_mudanca}]. Escrita: gestao.fn_ramo_licenca_definir(p_cliente_id,
// p_ramo, p_ligar, p_expiracao, p_motivo). Só master (o banco confere).
// ============================================================================
let edRamosCache = [];

async function edCarregarRamos(clienteId) {
    const w = document.getElementById('ed-ramos-wrapper');
    if (!w) return;
    w.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando ramos…</p>`;
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_ramos_da_empresa', { p_cliente_id: clienteId });
    if (error) { w.innerHTML = `<p class="text-xs" style="color:var(--danger)">Ramos indisponíveis: ${pmEsc(error.message)}</p>`; return; }
    edRamosCache = Array.isArray(data) ? data : [];
    edRenderRamos(clienteId);
}

function edRamoSituacao(r) {
    if (r.origem === 'imoveis') return r.ligado ? 'ligado · licença de Imóveis' : 'sem licença ativa de Imóveis';
    if (r.origem === 'incluido') return r.ligado ? 'ligado · vem com Imóveis' : 'desligado · sem Imóveis ativo';
    if (r.ligado) return 'ligado · licença do ramo';
    if (r.vencida) return 'desligado · validade vencida';
    return 'desligado';
}

function edRamoValidade(r) {
    if (r.origem !== 'licenca') return r.data_expiracao ? 'validade de Imóveis: ' + new Date(r.data_expiracao).toLocaleDateString('pt-BR') : 'Imóveis sem data';
    if (!r.licenca_id || (!r.ligado && !r.vencida)) return '';
    if (r.acompanha_imoveis) return 'validade: acompanha Imóveis';
    return r.data_expiracao ? 'validade: ' + new Date(r.data_expiracao).toLocaleDateString('pt-BR') : '';
}

function edRenderRamos(clienteId) {
    const w = document.getElementById('ed-ramos-wrapper');
    if (!w) return;
    const linhas = edRamosCache.map(r => {
        const um = r.ultima_mudanca;
        const umTxt = um ? `${um.acao === 'gestao.ramo.desligar' ? 'Desligado' : um.acao === 'fatia9b.migracao' ? 'Migrado do Premium Ampliado' : 'Ligado'} em ${new Date(um.quando).toLocaleDateString('pt-BR')}${um.quem ? ' por ' + pmEsc(um.quem) : ''}${um.motivo && um.acao !== 'fatia9b.migracao' ? ' · ' + pmEsc(um.motivo) : ''}` : '';
        const cor = r.ligado ? 'var(--pine)' : 'var(--sage)';
        const validade = edRamoValidade(r);
        const botao = !r.editavel ? '' : r.ligado
            ? `<button onclick="edRamoAbrirForm('${clienteId}','${r.ramo}',false)" class="px-3 py-1.5 rounded-lg text-[11px] font-bold" style="background:#f1f5f9;color:var(--ink)">Desligar</button>`
            : `<button onclick="edRamoAbrirForm('${clienteId}','${r.ramo}',true)" class="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white" style="background:var(--pine)">Ligar</button>`;
        return `
            <div class="p-2.5 rounded-xl mb-2" style="background:var(--paper)">
                <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-bold" style="color:var(--ink)">${pmEsc(r.nome)} <span class="text-[10px] font-normal" style="color:var(--sage)">· ${r.ativos} ativo(s)</span></p>
                        <p class="text-[10px] font-bold" style="color:${cor}">${edRamoSituacao(r)}${validade ? ' <span class="font-normal" style="color:var(--sage)">· ' + validade + '</span>' : ''}</p>
                        ${umTxt ? `<p class="text-[10px]" style="color:var(--sage)">${umTxt}</p>` : ''}
                    </div>
                    ${botao}
                </div>
                <div id="ed-ramo-form-${r.ramo}"></div>
            </div>`;
    }).join('');
    w.innerHTML = `
        <div class="border-2 rounded-xl p-3" style="border-color:var(--line);background:#fff">
            <p class="text-xs font-extrabold mb-1" style="color:var(--ink)">Ramos</p>
            <p class="text-[10px] mb-2" style="color:var(--sage)">Desligar um ramo tira a lente dele do app; os ativos continuam em Todo o patrimônio. Família e Outros bens vêm com Imóveis.</p>
            ${linhas || `<p class="text-xs" style="color:var(--sage)">Nenhum ramo no catálogo.</p>`}
        </div>`;
}

function edRamoAbrirForm(clienteId, ramo, ligar) {
    document.querySelectorAll('[id^="ed-ramo-form-"]').forEach(el => { el.innerHTML = ''; });
    const el = document.getElementById(`ed-ramo-form-${ramo}`);
    if (!el) return;
    const r = edRamosCache.find(x => x.ramo === ramo) || {};
    const amanha = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    el.innerHTML = ligar ? `
        <div class="flex flex-wrap items-end gap-2 mt-2">
            <div><label class="text-[10px] block" style="color:var(--sage)">Validade (opcional)</label>
                <input type="date" id="ed-ramo-data-${ramo}" min="${amanha}" class="p-1.5 border rounded text-[11px]">
                <span class="text-[9px] block" style="color:var(--sage)">em branco = acompanha Imóveis</span></div>
            <button onclick="edRamoConfirmar('${clienteId}','${ramo}',true)" class="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white" style="background:var(--pine)">Ligar ${pmEsc(r.nome || '')}</button>
            <button onclick="edRenderRamos('${clienteId}')" class="px-2 py-1.5 rounded-lg text-[11px]" style="color:var(--sage)">Cancelar</button>
        </div>
        <p id="ed-ramo-msg-${ramo}" class="text-[10px] mt-1" style="color:var(--danger)"></p>` : `
        <div class="flex flex-wrap items-end gap-2 mt-2">
            <div class="flex-1 min-w-[160px]"><label class="text-[10px] block" style="color:var(--sage)">Motivo (obrigatório, fica no log)</label>
                <input type="text" id="ed-ramo-motivo-${ramo}" placeholder="ex.: cliente não usa ${pmEsc((r.nome || '').toLowerCase())}" class="w-full p-1.5 border rounded text-[11px]"></div>
            <button onclick="edRamoConfirmar('${clienteId}','${ramo}',false)" class="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white" style="background:var(--danger)">Desligar ${pmEsc(r.nome || '')}</button>
            <button onclick="edRenderRamos('${clienteId}')" class="px-2 py-1.5 rounded-lg text-[11px]" style="color:var(--sage)">Cancelar</button>
        </div>
        <p class="text-[10px] mt-1" style="color:var(--sage)">${r.ativos || 0} ativo(s) continuam no banco e em Todo o patrimônio.</p>
        <p id="ed-ramo-msg-${ramo}" class="text-[10px] mt-1" style="color:var(--danger)"></p>`;
}

async function edRamoConfirmar(clienteId, ramo, ligar) {
    const msg = document.getElementById(`ed-ramo-msg-${ramo}`);
    let expiracao = null, motivo = null;
    if (ligar) {
        const v = (document.getElementById(`ed-ramo-data-${ramo}`) || {}).value || '';
        expiracao = v ? v + 'T23:59:59-03:00' : null;
    } else {
        motivo = ((document.getElementById(`ed-ramo-motivo-${ramo}`) || {}).value || '').trim();
        if (!motivo) { if (msg) msg.textContent = 'Diga o motivo para desligar.'; return; }
    }
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_ramo_licenca_definir', {
        p_cliente_id: clienteId, p_ramo: ramo, p_ligar: ligar, p_expiracao: expiracao, p_motivo: motivo
    });
    if (error) { if (msg) msg.textContent = error.message; return; }
    await edCarregarRamos(clienteId);
}

// ============================================================================
// LICENÇAS DA EMPRESA (v0.13.0) — ativa + histórico, com adiar data e mudar
// status. O lápis do card "Plano" apontava pra edAbrirTrocarPlano(), função
// que NUNCA existiu (clique não fazia nada). Agora abre este bloco.
// Banco: fn_gestao_licencas_empresa() / fn_gestao_licenca_ajustar()
// (SECURITY DEFINER, gate de master_plataforma, com rastro em log_acessos).
// ============================================================================
async function edAbrirLicencas(clienteId) {
    const w = document.getElementById('ed-licencas-wrapper');
    w.classList.remove('hidden');
    w.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando licenças…</p>`;
    const [{ data, error }, { data: planos, error: ePlanos }] = await Promise.all([
        dbAuth.rpc('fn_gestao_licencas_empresa', { p_cliente_id: clienteId }),
        dbAuth.from('planos').select('codigo, descricao, modulo').eq('ativo', true).order('modulo').order('codigo'), // v0.18.0 — pro select "Trocar plano"
    ]);
    if (error) { w.innerHTML = `<p class="text-xs" style="color:var(--danger)">${pmEsc(error.message)}</p>`; return; }
    if (ePlanos) console.warn('[empresas] Falha ao carregar planos ativos (troca de plano ficará indisponível):', ePlanos.message);
    const linhas = data || [];
    const hoje = new Date().toISOString().slice(0, 10);
    w.innerHTML = `
        <div class="border-2 rounded-xl p-3" style="border-color:var(--line);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <p class="text-xs font-extrabold" style="color:var(--ink)">Licenças desta empresa</p>
                <button onclick="document.getElementById('ed-licencas-wrapper').classList.add('hidden')" class="text-xs" style="color:var(--sage)">fechar</button>
            </div>
            ${linhas.length ? linhas.map(l => {
                const venc = l.data_expiracao ? new Date(l.data_expiracao).toISOString().slice(0, 10) : '';
                const dias = l.dias_para_expirar;
                const cor = l.status !== 'ativo' ? 'var(--sage)' : (dias === null ? 'var(--pine)' : dias < 0 ? 'var(--danger)' : dias <= 15 ? 'var(--warning)' : 'var(--pine)');
                const rotuloPrazo = dias === null ? 'sem data de expiração' : dias < 0 ? `expirou há ${Math.abs(dias)} dia(s)` : `expira em ${dias} dia(s)`;
                // v0.18.0 — planos do MESMO módulo desta licença, pra nunca
                // oferecer trocar uma licença 'imoveis' pra um plano
                // 'gestao' (o banco também valida isso, esta lista só evita
                // o erro na cara — REGRAS §gate de escolha só com opção válida).
                const planosDoModulo = (planos || []).filter(p => p.modulo === l.modulo);
                const opcoesPlano = planosDoModulo.length
                    ? planosDoModulo.map(p => `<option value="${p.codigo}" ${p.codigo === l.plano_codigo ? 'selected' : ''}>${pmEsc(p.descricao || p.codigo)}</option>`).join('')
                    : `<option value="${pmEsc(l.plano_codigo)}" selected>${pmEsc(l.plano_codigo)}</option>`;
                return `
                <div class="p-2.5 rounded-xl mb-2" style="background:var(--paper)">
                    <div class="flex items-center justify-between">
                        <p class="text-xs font-bold" style="color:var(--ink)">${pmEsc(l.plano_codigo)} <span class="text-[10px] font-normal" style="color:var(--sage)">· ${pmEsc(l.modulo || '—')}${l.plano_pagamento ? ' · ' + pmEsc(l.plano_pagamento) : ''}</span></p>
                        <span class="text-[10px] font-bold" style="color:${cor}">${pmEsc(l.status)} · ${rotuloPrazo}</span>
                    </div>
                    <p class="text-[10px] mb-2" style="color:var(--sage)">início ${l.data_inicio ? new Date(l.data_inicio).toLocaleDateString('pt-BR') : '—'}${l.atualizado_em ? ' · alterada em ' + new Date(l.atualizado_em).toLocaleDateString('pt-BR') : ''}</p>
                    <div class="flex flex-wrap items-end gap-2">
                        <div><label class="text-[10px] block" style="color:var(--sage)">Plano</label>
                            <select id="ed-lic-plano-${l.id}" class="p-1.5 border rounded text-[11px]" ${planosDoModulo.length ? '' : 'disabled title="Não achei planos ativos deste módulo"'}>
                                ${opcoesPlano}
                            </select></div>
                        <div><label class="text-[10px] block" style="color:var(--sage)">Nova expiração</label>
                            <input type="date" id="ed-lic-data-${l.id}" value="${venc}" class="p-1.5 border rounded text-[11px]">
                            <span class="text-[9px] block" style="color:var(--sage)">deixe em branco pra sem expiração</span></div>
                        <div><label class="text-[10px] block" style="color:var(--sage)">Status</label>
                            <select id="ed-lic-status-${l.id}" class="p-1.5 border rounded text-[11px]">
                                ${['ativo', 'suspenso', 'cancelado', 'expirado'].map(x => `<option value="${x}" ${l.status === x ? 'selected' : ''}>${x}</option>`).join('')}
                            </select></div>
                        <div class="flex-1 min-w-[140px]"><label class="text-[10px] block" style="color:var(--sage)">Motivo (fica no log)</label>
                            <input type="text" id="ed-lic-motivo-${l.id}" placeholder="ex.: prorrogação comercial" class="w-full p-1.5 border rounded text-[11px]"></div>
                        <button onclick="edSalvarLicenca('${l.id}','${clienteId}')" class="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white" style="background:var(--pine)">Salvar</button>
                        <button onclick="edAdiarLicenca('${l.id}', 30)" class="px-2 py-1.5 rounded-lg text-[11px] font-bold" style="background:#f1f5f9">+30 dias</button>
                    </div>
                </div>`;
            }).join('') : `<p class="text-xs" style="color:var(--sage)">Esta empresa não tem licença cadastrada.</p>`}
            <p class="text-[10px] mt-1" style="color:var(--sage)">Hoje é ${new Date(hoje).toLocaleDateString('pt-BR')}. Adiar a data zera o ciclo de aviso — as mensagens de "licença vencendo" recomeçam a contar. Campo de expiração vazio = sem expiração. Toda alteração fica registrada em log_acessos (gestao.licenca_ajustada).</p>
        </div>`;
}

function edAdiarLicenca(licencaId, dias) {
    const el = document.getElementById(`ed-lic-data-${licencaId}`);
    const base = el.value ? new Date(el.value + 'T00:00:00') : new Date();
    const alvo = base < new Date() ? new Date() : base;
    alvo.setDate(alvo.getDate() + dias);
    el.value = alvo.toISOString().slice(0, 10);
}

async function edSalvarLicenca(licencaId, clienteId) {
    const data = document.getElementById(`ed-lic-data-${licencaId}`).value || null;
    const status = document.getElementById(`ed-lic-status-${licencaId}`).value;
    const motivo = document.getElementById(`ed-lic-motivo-${licencaId}`).value.trim() || null;
    // v0.18.0 — campo select pode nem existir (planosDoModulo vazio → select
    // disabled com o próprio código atual como única opção — ainda assim
    // funciona, só não deixa trocar de verdade).
    const elPlano = document.getElementById(`ed-lic-plano-${licencaId}`);
    const novoPlano = elPlano ? elPlano.value : null;
    // Campo de data vazio SEMPRE significa "sem expiração" (nunca "não
    // mexer") — é assim que a tela sempre funcionou pro usuário; o que
    // faltava era o banco tratar null como null, não como "mantém a data
    // antiga" (achado do Nicola, 19/09).
    const { error } = await dbAuth.rpc('fn_gestao_licenca_ajustar', {
        p_licenca_id: licencaId, p_nova_expiracao: data, p_status: status, p_motivo: motivo,
        p_novo_plano_codigo: novoPlano, p_limpar_expiracao: data === null
    });
    if (error) { alert('Não consegui salvar: ' + error.message); return; }
    await edAbrirLicencas(clienteId);
    empresasAbrirFicha(clienteId);
}
