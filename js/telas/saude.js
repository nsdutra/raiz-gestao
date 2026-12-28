// ============================================================================
// js/telas/saude.js — Raiz Gestão
//
// v0.16.0 (28/12/2026, sessão 20261228-1233-central-ajuda, demanda 52a1bb14; PLANO_EXECUCAO_ONDA1_NAVEGACAO_RAIZ v1.0.0, de acordo do
// Nicola 28/12 18:26) — filtro "Tipo de registro" sobre as funções mais usadas do app e bloco "Navegação no app": telas, painéis e
// explicações mais abertos (gestao.fn_funcoes_mais_usadas_app com p_categoria). Versão anterior: 0.15.0
//
// v0.15.0 (25/11/2026, sessão 20261125-2002-porta-ia-f2, demanda e3298a8a; FICHA_PORTA_UNICA_IA_RAIZ v1.2.0 §10, de acordo do Nicola
// 25/11 20:02) — nova seção "Situação da IA" no topo (independe do filtro): por provedor, estado (verde/vermelho) com motivo e
// desde quando, último ok, chamadas e falhas em 24 h, gasto estimado do mês × limite (barra) e o limite e as faixas de aviso
// editáveis (gestao.fn_ia_saude_painel / gestao.fn_ia_limite_definir). O aviso no WhatsApp comercial sai do banco (queda, volta e
// faixa de gasto, conferida todo dia às 08:17).
//
// v0.14.0 (25/09/2026) — nova seção "IA — erros agrupados (funcionalidade,
// canal, modelo, motivo)" (demanda 307993f1), logo abaixo da tabela de
// custo por produto/modelo: chama gestao.fn_saude_erros_agrupados() (nova,
// mesma fonte ia_eventos_log de "Erros de IA" acima, agrupada) pra achar
// padrão de erro sem precisar rodar SQL. Mesma tabela que alimenta o
// "comportamento parado" novo do Cockpit (cockpit.js v1.4.0) — aqui é o
// agrupado do período inteiro escolhido no filtro, lá é só últimas 24h/3
// erros seguidos por funcionalidade+canal. Falha graciosamente (mesmo
// padrão de fn_saude_custo_ia_real) se a função ainda não existir no
// ambiente.
//
// v0.13.0 (22/09/2026) — pedido do Nicola: visão do sucesso/falha de cada
// carga automática de indicadores (SGS/BCB — IPCA, IGP-M, INCC-DI, Selic,
// CDI, IVG-R, Entrega B1.1). Nova seção "Captura de indicadores", logo
// abaixo do cabeçalho, independente do filtro de empresa/pessoa/período
// (é log operacional, não dado de cliente) — mostra a última execução
// (ok/falha por série, com a competência mais recente gravada ou o erro) e
// as últimas 5 execuções, lendo indicador_captura_execucoes (migration
// indicador_captura_execucoes_v1, gravada pela Edge Function
// capturar-indicadores v1.1.0). Preenche exatamente o gap que o card
// "Infraestrutura — não disponível" no rodapé desta tela já apontava
// (erros de Edge Function sem fonte de dado) — só para esta function, que
// agora grava seu próprio log.
//
// v0.12.1 (07/09/2026) — "O que está no ar" migrou pra tela Código (pedido do
// Nicola). sdRenderNoAr fica exportável mas não é mais chamada daqui.
//
// v0.12.0 (07/09/2026) — E.5 (revisão pós-fatia 8): seção "O que está no
// ar" no topo — bot (edge_function_versoes: versão, data, último boot), app
// (versoes.json publicado em app.raizpatrimonio.com.br, lido sem cache) e
// este Gestão (APP_VERSAO). Responde "o deploy chegou?" sem abrir 3 lugares.
//
// v0.11.5 — NOVA seção "IA — real (registro imediato) × log de negócio",
// pedido explícito do Nicola depois da investigação que achou um gap
// entre o Console da Anthropic e ia_eventos_log (ver HANDOFF_TOKENS_IA_
// 2026-08-30.md). Chama gestao.fn_saude_custo_ia_real() (nova, lê
// ia_chamadas_tentativas — gravada IMEDIATAMENTE após a resposta da
// Anthropic/Google voltar, antes de qualquer lógica de negócio) e mescla
// com fn_saude_custo_ia (já existente, ia_eventos_log) numa tabela só,
// por produto+modelo, com coluna de diferença — mostra o gap de relance,
// sem precisar rodar SQL. Card "Diferença" fica verde quando bate (< meio
// centavo de diferença) e âmbar quando não bate. Falha graciosamente se
// a migration/RPC nova ainda não existir no ambiente (mostra aviso, não
// quebra o resto da tela). Filtro de Pessoa não se aplica a esta seção
// (ia_chamadas_tentativas não guarda pessoa_id, só cliente_id) — avisado
// no ícone de info. Requer ia_chamadas_tentativas.sql (migration
// migrations_ia_chamadas_tentativas_2026-08-30.sql — já aplicada neste
// banco via MCP do Supabase, não precisa rodar de novo).
//
// v0.11.4 — custo de IA detalhado por PRODUTO (Claude/Gemini) e MODELO,
// com volume de chamadas por linha + total geral (gestao.fn_saude_custo_ia,
// nova — substitui os 4 campos agregados que fn_saude_resumo tinha desde
// v0.11.1). Produto vem de gestao.ia_precos_modelo.produto, com fallback
// pelo prefixo do nome do modelo pra não sumir um modelo novo sem preço
// cadastrado ainda. Total geral é somado no front-end a partir das linhas
// (uma soma só, sem duplicar em 2 RPCs).
//
// v0.11.1 — "Bytes processados por IA" trocado por uma aproximação real de
// custo (USD): soma tokens_entrada/tokens_saida de ia_eventos_log × preço
// por modelo (gestao.ia_precos_modelo, tabela editável — atualizar preço
// não requer deploy de código).
//
// v0.11.0 — filtro de empresa/pessoa/período (data início/fim, padrão
// últimos 7 dias) atuando em TODA a tela — troca as janelas fixas antigas
// (24h de IA, 7d de acessos) por gestao.fn_saude_resumo(p_data_inicio,
// p_data_fim, p_cliente_id, p_pessoa_id). "Licenças vencendo" continua
// olhando os PRÓXIMOS 7 dias fixos (é janela pra frente, não teria sentido
// reaproveitar o período histórico selecionado), mas passa a respeitar o
// filtro de empresa.
//
// NOVO desde v0.11.0 — o aviso de "Storage/IA não disponível" ficou
// desatualizado desde que o Cofre de Documentos entrou em produção:
//   - Storage: bytes + arquivos de public.cofre_documentos, no período.
//   - Mensagens de WhatsApp: ia_eventos_log canal='whatsapp', contando
//     mensagem (whatsapp_message_id distinto) + eventos sem id (ex.:
//     pró-ativas do bot).
// Edge Functions/uptime do Supabase/GitHub Pages continuam SEM fonte de
// dado nenhuma no banco — aviso mantido, não inventamos número.
//
// Requer gestao_fase6_filtro_periodo_saude_v1.sql,
// gestao_fase6_empresas_pessoas_adocao_v1.sql (fn_lista_pessoas, usada
// aqui pro seletor de pessoa), gestao_fase6_fix_tipos_e_rls_v1.sql e
// gestao_fase6_custo_ia_por_modelo_v1.sql.
// ============================================================================

let sdEmpresas = [];
let sdPessoas = [];


// ----------------------------------------------------------------------------
// v0.12.0 (E.5) — "O QUE ESTÁ NO AR": bot (edge_function_versoes: versão,
// data e último boot) + app (versoes.json publicado no site — a mesma
// fonte que ⚙️ › Versões do app usa como "esperado") + este Gestão
// (APP_VERSAO). Não mostra o "rodando" do app: isso é por aparelho, só o
// próprio app consegue medir. Aqui a pergunta é "o deploy chegou?".
// ----------------------------------------------------------------------------
const SD_URL_VERSOES_APP = 'https://app.raizpatrimonio.com.br/versoes.json';
async function sdRenderNoAr() {
    const el = document.getElementById('sd-no-ar'); if (!el) return;
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Conferindo o que está no ar…</p>`;
    const [bot, app] = await Promise.all([
        dbAuth.from('edge_function_versoes').select('funcao, versao, data_versao, ultimo_boot').order('funcao'),
        fetch(SD_URL_VERSOES_APP + '?v=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))).catch(e => ({ erro: e.message })),
    ]);
    const fmtDt = (iso) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    const idade = (iso) => { if (!iso) return ''; const h = (Date.now() - new Date(iso).getTime()) / 36e5; return h < 1 ? 'há menos de 1 h' : h < 48 ? `há ${Math.round(h)} h` : `há ${Math.round(h / 24)} d`; };
    const linhasBot = (bot.data || []).map(b => `
        <div class="flex items-center justify-between py-1.5 border-b" style="border-color:var(--line)">
            <div class="min-w-0"><b class="text-xs" style="color:var(--ink)">${pmEsc(b.funcao)}</b><div class="text-[10px]" style="color:var(--sage)">último boot ${fmtDt(b.ultimo_boot)} · ${idade(b.ultimo_boot)}</div></div>
            <span class="text-xs font-bold" style="color:var(--pine)">v${pmEsc(b.versao)}</span>
        </div>`).join('') || `<p class="text-xs" style="color:var(--danger)">${bot.error ? 'Erro: ' + pmEsc(bot.error.message) : 'Nenhuma function registrada.'}</p>`;
    const arqs = app && app.arquivos ? Object.entries(app.arquivos) : [];
    const linhasApp = app.erro ? `<p class="text-xs" style="color:var(--danger)">Não consegui ler ${SD_URL_VERSOES_APP}: ${pmEsc(app.erro)}</p>` : `
        <div class="flex items-center justify-between py-1.5 border-b" style="border-color:var(--line)"><b class="text-xs" style="color:var(--ink)">index.html</b><span class="text-xs font-bold" style="color:var(--pine)">${pmEsc(app.arquivos?.['index.html'] || '—')}</span></div>
        <details class="mt-1"><summary class="text-[11px] cursor-pointer" style="color:var(--sage)">${arqs.length - 1} módulos · gerado ${pmEsc(app.gerado_em || '')}</summary>
            ${arqs.filter(([k]) => k !== 'index.html').map(([k, v]) => `<div class="flex justify-between text-[11px] py-0.5"><span class="font-mono" style="color:var(--ink)">${pmEsc(k)}</span><span style="color:var(--sage)">${pmEsc(v)}</span></div>`).join('')}
        </details>`;
    el.innerHTML = `
        <div class="rounded-2xl border-2 p-4" style="border-color:var(--line);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <b class="text-sm" style="color:var(--ink)">O que está no ar</b>
                <button onclick="sdRenderNoAr()" class="text-[11px] font-bold" style="color:var(--pine)">Atualizar</button>
            </div>
            <div class="grid md:grid-cols-3 gap-4">
                <div><p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">🤖 Bot · Edge Functions</p>${linhasBot}</div>
                <div><p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">📱 App · versoes.json do site</p>${linhasApp}</div>
                <div><p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">🧭 Este Gestão</p><div class="flex items-center justify-between py-1.5 border-b" style="border-color:var(--line)"><b class="text-xs" style="color:var(--ink)">gestao.raizpatrimonio.com.br</b><span class="text-xs font-bold" style="color:var(--pine)">${typeof APP_VERSAO !== 'undefined' ? APP_VERSAO : '—'}</span></div></div>
            </div>
            <p class="text-[10px] mt-2" style="color:var(--sage)">"Esperado" do app = versoes.json publicado (o que o deploy mandou). O "rodando" de cada aparelho só o próprio app mede em ⚙️ › Versões.</p>
        </div>`;
}

// ----------------------------------------------------------------------------
// v0.13.0 — "CAPTURA DE INDICADORES": sucesso/falha de cada rodada da Edge
// Function capturar-indicadores (SGS/BCB). Independente do filtro de
// empresa/pessoa/período da tela — é log operacional, não dado de cliente.
// ----------------------------------------------------------------------------
// v0.15.0 — Situação da IA (porta única). Valores em US$ no padrão brasileiro; datas em Brasília.
const SD_IA_NOME = { anthropic: 'Anthropic (Claude)', gemini: 'Google (Gemini)' };
const SD_IA_MOTIVO = { limite_conta: 'limite de gasto da conta atingido', chave: 'chave de acesso recusada' };
function sdUsd(v) { return v == null ? '—' : 'US$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function sdQuando(iso) { return iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'; }
async function sdRenderSituacaoIA() {
    const el = document.getElementById('sd-ia-situacao'); if (!el) return;
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando situação da IA…</p>`;
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_ia_saude_painel');
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro ao carregar a situação da IA: ${pmEsc(error.message)}</p>`; return; }
    const cards = (data || []).map(p => {
        const fora = p.estado === 'indisponivel';
        const lim = Number(p.limite_mensal_usd || 0);
        const pct = lim > 0 ? Math.min(100, Math.round(Number(p.gasto_mes_usd || 0) / lim * 1000) / 10) : null;
        const corBarra = pct == null ? 'var(--line)' : pct >= 95 ? 'var(--danger)' : pct >= 80 ? 'var(--warning)' : 'var(--success)';
        return `
        <div class="p-3 rounded-xl border-2" style="border-color:${fora ? 'var(--danger)' : 'var(--line)'};background:${fora ? 'var(--danger-bg)' : 'var(--paper)'}">
            <div class="flex items-center justify-between mb-1">
                <b class="text-xs" style="color:var(--ink)">${pmEsc(SD_IA_NOME[p.provedor] || p.provedor)}</b>
                <span class="text-xs font-bold" style="color:${fora ? 'var(--danger)' : 'var(--success)'}">${fora ? '● Fora do ar' : '● Funcionando'}</span>
            </div>
            ${fora ? `<p class="text-[11px] mb-1" style="color:var(--danger)">${pmEsc(SD_IA_MOTIVO[p.motivo] || p.motivo || 'falha')} desde ${sdQuando(p.desde)}</p>` : ''}
            <p class="text-[11px]" style="color:var(--sage)">Último ok: ${sdQuando(p.ultimo_ok)} · 24 h: ${p.chamadas_24h} chamada(s), ${p.falhas_24h} falha(s)</p>
            <div class="mt-2">
                <div class="flex items-center justify-between text-[11px]">
                    <span style="color:var(--ink)">Gasto estimado do mês: <b>${sdUsd(p.gasto_mes_usd)}</b>${lim > 0 ? ` de ${sdUsd(lim)} (${String(pct).replace('.', ',')}%)` : ''}</span>
                    ${p.aviso_gasto_pct ? `<span class="font-bold" style="color:var(--warning)">aviso de ${p.aviso_gasto_pct}% enviado</span>` : ''}
                </div>
                <div class="h-2 rounded-full mt-1" style="background:var(--line)"><div class="h-2 rounded-full" style="width:${pct ?? 0}%;background:${corBarra}"></div></div>
            </div>
            <div class="flex flex-wrap gap-2 mt-3 items-end">
                <label class="flex flex-col gap-1"><span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Limite do mês (US$)</span>
                    <input id="sd-ia-lim-${p.provedor}" inputmode="decimal" value="${lim > 0 ? String(lim).replace('.', ',') : ''}" placeholder="ex.: 50,00" class="text-xs p-2 rounded-lg border-2" style="border-color:var(--line);width:110px"></label>
                <label class="flex flex-col gap-1"><span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Avisar em (%)</span>
                    <input id="sd-ia-av-${p.provedor}" value="${(p.avisos_pct || [80, 95]).join(', ')}" class="text-xs p-2 rounded-lg border-2" style="border-color:var(--line);width:90px"></label>
                <button onclick="sdIaSalvarLimite('${p.provedor}')" class="text-xs font-bold px-3 py-2 rounded-lg text-white" style="background:var(--pine)">Salvar</button>
            </div>
        </div>`;
    }).join('');
    el.innerHTML = `
        <div class="rounded-2xl border-2 p-4" style="border-color:var(--line);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <b class="text-sm" style="color:var(--ink)">Situação da IA</b>
                <button onclick="sdRenderSituacaoIA()" class="text-[11px] font-bold" style="color:var(--pine)">Atualizar</button>
            </div>
            <div class="grid md:grid-cols-2 gap-3">${cards || '<p class="text-xs" style="color:var(--sage)">Sem provedores cadastrados.</p>'}</div>
            <p class="text-[10px] mt-2" style="color:var(--sage)">O gasto é a estimativa do Raiz pelas chamadas registradas (pode ficar abaixo do console do provedor). Queda, volta e faixas de gasto avisam o WhatsApp comercial; o gasto é conferido todo dia às 08:17.</p>
        </div>`;
}
async function sdIaSalvarLimite(provedor) {
    const txt = (document.getElementById('sd-ia-lim-' + provedor)?.value || '').trim();
    const limite = txt ? Number(txt.replace(/\./g, '').replace(',', '.')) : null;
    if (txt && !(limite > 0)) { gestaoErro('Limite inválido. Use, por exemplo, 50,00.'); return; }
    const avisos = (document.getElementById('sd-ia-av-' + provedor)?.value || '').split(/[,;\s]+/).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 100);
    const { error } = await dbAuth.schema('gestao').rpc('fn_ia_limite_definir', { p_provedor: provedor, p_limite_usd: limite, p_avisos: avisos.length ? avisos : [80, 95] });
    if (error) { gestaoErro(error.message); return; }
    sdRenderSituacaoIA();
}

async function sdRenderIndicadores() {
    const el = document.getElementById('sd-indicadores'); if (!el) return;
    el.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando captura de indicadores…</p>`;
    const { data, error } = await dbAuth.from('indicador_captura_execucoes')
        .select('executado_em, series_total, series_ok, series_falha, detalhe, duracao_ms')
        .order('executado_em', { ascending: false })
        .limit(5);
    if (error) { el.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro ao carregar captura de indicadores: ${pmEsc(error.message)}</p>`; return; }

    const fmtDt = (iso) => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    const linhas = data || [];
    const ultima = linhas[0];
    const corStatus = (falha) => falha > 0 ? 'var(--danger)' : 'var(--success)';

    const ultimaBox = ultima ? `
        <div class="p-3 rounded-xl border-2 mb-3" style="border-color:var(--line);background:var(--paper)">
            <div class="flex items-center justify-between mb-2">
                <b class="text-xs" style="color:var(--ink)">Última carga: ${fmtDt(ultima.executado_em)}</b>
                <span class="text-xs font-bold" style="color:${corStatus(ultima.series_falha)}">${ultima.series_ok}/${ultima.series_total} série(s) ok</span>
            </div>
            <div class="grid grid-cols-3 md:grid-cols-6 gap-2">
                ${Object.entries(ultima.detalhe || {}).map(([codigo, v]) => `
                    <div class="text-center">
                        <p class="text-[10px] font-bold uppercase" style="color:var(--sage)">${pmEsc(codigo)}</p>
                        <p class="text-xs font-bold" style="color:${v.ok ? 'var(--success)' : 'var(--danger)'}">${v.ok ? '✓' : '✗'}</p>
                        <p class="text-[9px] truncate" title="${pmEsc(v.ok ? (v.ultima_competencia || '') : (v.erro || ''))}" style="color:var(--sage)">${v.ok ? pmEsc(v.ultima_competencia || '—') : pmEsc((v.erro || '').slice(0, 28))}</p>
                    </div>
                `).join('')}
            </div>
        </div>` : `<p class="text-xs" style="color:var(--sage)">Nenhuma execução registrada ainda — a primeira roda automaticamente todo dia às 09:00 (horário de Brasília), ou pode ser disparada manualmente.</p>`;

    const historico = linhas.map(l => `
        <div class="flex items-center justify-between py-1 border-t text-[11px]" style="border-color:var(--line)">
            <span style="color:var(--sage)">${fmtDt(l.executado_em)}</span>
            <span style="font-weight:bold;color:${corStatus(l.series_falha)}">${l.series_ok}/${l.series_total} ok</span>
            <span style="color:var(--sage)">${l.duracao_ms != null ? (l.duracao_ms / 1000).toFixed(1) + 's' : '—'}</span>
        </div>`).join('');

    el.innerHTML = `
        <div class="rounded-2xl border-2 p-4 mb-6" style="border-color:var(--line);background:#fff">
            <div class="flex items-center justify-between mb-2">
                <b class="text-sm" style="color:var(--ink)">Captura de indicadores (SGS/BCB)</b>
                <button onclick="sdRenderIndicadores()" class="text-[11px] font-bold" style="color:var(--pine)">Atualizar</button>
            </div>
            ${ultimaBox}
            ${linhas.length ? `<p class="text-[10px] font-bold uppercase mb-1" style="color:var(--sage)">Últimas execuções</p>${historico}` : ''}
            <p class="text-[10px] mt-2" style="color:var(--sage)">IPCA, IGP-M, INCC-DI, Selic, CDI e IVG-R via SGS/BCB — roda sozinha todo dia às 09:00 (horário de Brasília), job separado do diario-eventos.</p>
        </div>`;
}

async function telaSaudeInit() {
    const area = document.getElementById('area-conteudo');
    area.innerHTML = `<p class="text-sm" style="color:var(--sage)">Carregando Saúde...</p>`;

    if (sdEmpresas.length === 0 || sdPessoas.length === 0) {
        const [{ data: empresas, error: eEmp }, { data: pessoas, error: ePes }] = await Promise.all([
            dbAuth.schema('gestao').rpc('fn_lista_empresas'),
            dbAuth.schema('gestao').rpc('fn_lista_pessoas')
        ]);
        if (eEmp || ePes) { gestaoErro((eEmp || ePes).message); return; }
        sdEmpresas = empresas || [];
        sdPessoas = pessoas || [];
    }

    area.innerHTML = `
        <div class="mb-4">
            <h1 class="text-lg font-extrabold" style="color:var(--ink)">Saúde</h1>
            <p class="text-xs mt-0.5" style="color:var(--sage)">Filtro de empresa/pessoa/período abaixo afeta todas as informações desta tela, exceto a captura de indicadores (log operacional, não é dado de cliente).</p>
        </div>

        <div id="sd-ia-situacao" class="mb-6"></div>
        <div id="sd-indicadores" class="mb-6"></div>

        <div class="flex flex-wrap gap-2 mb-5 items-end">
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Empresa</span>
                <select id="sd-filtro-empresa" onchange="sdMudarEmpresa()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                    <option value="">Todas as empresas</option>
                    ${sdEmpresas.map(e => `<option value="${e.cliente_id}">${pmEsc(e.nome_empresa)}</option>`).join('')}
                </select>
            </label>
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Pessoa</span>
                <select id="sd-filtro-pessoa" onchange="sdCarregar()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line);min-width:160px">
                    <option value="">Todas as pessoas</option>
                    ${sdPessoas.map(p => `<option value="${p.pessoa_id}" data-cliente="${p.cliente_id}">${pmEsc(p.nome)} · ${pmEsc(p.nome_empresa)}</option>`).join('')}
                </select>
            </label>
            <label class="flex flex-col gap-1">
                <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Tipo de registro</span>
                <select id="sd-filtro-categoria" onchange="sdCarregar()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                    ${SD_CATEGORIAS.map(([v, rotulo]) => `<option value="${v}">${rotulo}</option>`).join('')}
                </select>
            </label>
            ${gestaoFiltroPeriodoHtml('sd', 7)}
            <button onclick="sdCarregar()" class="text-xs font-bold px-3 py-2 rounded-lg text-white" style="background:var(--pine)">Aplicar</button>
        </div>

        <div id="sd-conteudo"></div>
    `;

    sdRenderSituacaoIA();
    sdRenderIndicadores();
    sdCarregar();
}

// Ao trocar a empresa, restringe o <select> de pessoa às pessoas daquela
// empresa (a lista completa já está em memória — filtro é só de exibição
// de <option>, não recarrega nada do banco).
function sdMudarEmpresa() {
    const clienteId = document.getElementById('sd-filtro-empresa').value;
    const selPessoa = document.getElementById('sd-filtro-pessoa');
    const atual = selPessoa.value;
    const opcoes = sdPessoas.filter(p => !clienteId || p.cliente_id === clienteId);
    selPessoa.innerHTML = `<option value="">Todas as pessoas</option>` +
        opcoes.map(p => `<option value="${p.pessoa_id}" data-cliente="${p.cliente_id}">${pmEsc(p.nome)} · ${pmEsc(p.nome_empresa)}</option>`).join('');
    // Mantém a pessoa selecionada se ela ainda pertence à empresa escolhida.
    if (opcoes.some(p => p.pessoa_id === atual)) selPessoa.value = atual;
    sdCarregar();
}

// categorias calculadas pelo banco em log_acessos.categoria; navegação e ajuda têm bloco próprio
const SD_CATEGORIAS = [['', 'Todos'], ['funcao', 'Funções'], ['login', 'Entradas e saídas'], ['comunicacao', 'Comunicações'],
    ['opiniao', 'Opiniões'], ['rotina', 'Rotinas automáticas'], ['equipe_raiz', 'Equipe Raiz']];

async function sdCarregar() {
    const el = document.getElementById('sd-conteudo');
    el.innerHTML = `<p class="text-sm" style="color:var(--sage)">Carregando...</p>`;

    const { inicio, fim } = gestaoLerFiltroPeriodo('sd');
    const clienteId = document.getElementById('sd-filtro-empresa').value || null;
    const pessoaId = document.getElementById('sd-filtro-pessoa').value || null;

    const categoria = document.getElementById('sd-filtro-categoria').value || null;
    const [{ data, error }, { data: topApp, error: e2 }, { data: topBot, error: e3 }, { data: custoIa, error: e4 }, { data: custoIaReal, error: e5 }, { data: errosAgrupados, error: e6 }, { data: topTelas, error: e7 }, { data: topAjuda, error: e8 }] = await Promise.all([
        dbAuth.schema('gestao').rpc('fn_saude_resumo', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId }),
        dbAuth.schema('gestao').rpc('fn_funcoes_mais_usadas_app', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId, p_categoria: categoria }),
        dbAuth.schema('gestao').rpc('fn_funcoes_mais_usadas_bot', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId }),
        dbAuth.schema('gestao').rpc('fn_saude_custo_ia', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId }),
        dbAuth.schema('gestao').rpc('fn_saude_custo_ia_real', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId }),
        dbAuth.schema('gestao').rpc('fn_saude_erros_agrupados', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId }),
        dbAuth.schema('gestao').rpc('fn_funcoes_mais_usadas_app', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId, p_categoria: 'navegacao' }),
        dbAuth.schema('gestao').rpc('fn_funcoes_mais_usadas_app', { p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId, p_pessoa_id: pessoaId, p_categoria: 'ajuda' })
    ]);
    if (error) { el.innerHTML = `<p class="text-sm" style="color:var(--danger)">Erro: ${error.message}</p>`; return; }
    const s = (data && data[0]) || {};
    if (e7 || e8) console.warn('Navegação indisponível:', (e7 || e8).message);
    if (e2 || e3) console.warn('Funções mais usadas indisponível:', (e2 || e3).message);
    if (e4) { el.innerHTML = `<p class="text-sm" style="color:var(--danger)">Erro ao carregar custo de IA: ${e4.message}</p>`; return; }
    // NOVO (30/08/2026) — fn_saude_custo_ia_real não bloqueia a tela se
    // falhar (migration nova, pode não existir ainda em algum ambiente) —
    // só avisa no console e a seção de comparação mostra "indisponível".
    if (e5) console.warn('Custo real (ia_chamadas_tentativas) indisponível:', e5.message);
    // NOVO (25/09/2026, demanda 307993f1) — fn_saude_erros_agrupados
    // também não bloqueia a tela se falhar: mesma lógica de degradação
    // graciosa das outras RPCs novas.
    if (e6) console.warn('Erros agrupados (fn_saude_erros_agrupados) indisponível:', e6.message);
    const linhasErros = errosAgrupados || [];
    const erroDisponivel = !e6;

    const taxaErro = Number(s.ia_taxa_erro_periodo) || 0;
    const toneErro = taxaErro >= 10 ? 'red' : taxaErro > 0 ? 'amber' : 'green';
    const maiorApp = Math.max(1, ...(topApp || []).map(a => Number(a.qtd)));
    const maiorBot = Math.max(1, ...(topBot || []).map(b => Number(b.qtd)));

    // Total geral somado aqui a partir das linhas de fn_saude_custo_ia —
    // uma soma só, em vez de duplicar em mais uma RPC.
    const linhasIa = custoIa || [];
    const totalChamadas = linhasIa.reduce((s, l) => s + Number(l.chamadas || 0), 0);
    const totalTokIn = linhasIa.reduce((s, l) => s + Number(l.tokens_entrada || 0), 0);
    const totalTokOut = linhasIa.reduce((s, l) => s + Number(l.tokens_saida || 0), 0);
    const totalCusto = linhasIa.reduce((s, l) => s + Number(l.custo_estimado_usd || 0), 0);
    const fmtUsd = (v) => 'US$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    const fmtNum = (v) => Number(v).toLocaleString('pt-BR');

    // NOVO (30/08/2026) — comparação com ia_chamadas_tentativas (log
    // imediato, gravado antes de qualquer lógica de negócio — ver
    // HANDOFF_TOKENS_IA_2026-08-30.md). Mescla as 2 fontes por
    // produto+modelo pra mostrar lado a lado numa tabela só; qualquer
    // diferença aparece na hora, sem precisar rodar SQL. Filtro de
    // Pessoa não se aplica à fonte "real" (a tabela não guarda
    // pessoa_id) — avisado no ícone de info.
    const linhasReal = custoIaReal || [];
    const totalCustoReal = linhasReal.reduce((s, l) => s + Number(l.custo_estimado_usd || 0), 0);
    const diferencaTotal = totalCustoReal - totalCusto;
    const chaveDe = (l) => `${l.produto}|${l.modelo}`;
    const porChaveLog = new Map(linhasIa.map(l => [chaveDe(l), l]));
    const porChaveReal = new Map(linhasReal.map(l => [chaveDe(l), l]));
    const todasAsChaves = [...new Set([...porChaveLog.keys(), ...porChaveReal.keys()])].sort();
    const comparativoDisponivel = !e5;

    el.innerHTML = `
        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            IA — período selecionado
            ${gestaoInfoIcone('Vem de ia_eventos_log: todo evento de IA (passiva, proativa ou conversacional) do bot grava um "resultado". Taxa de erro = eventos com resultado=erro / total, no período.')}
        </h2>
        <div class="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
            ${gestaoCardMetrica('Eventos de IA', s.ia_eventos_periodo ?? 0)}
            ${gestaoCardMetrica('Erros de IA', s.ia_erros_periodo ?? 0, Number(s.ia_erros_periodo) > 0 ? 'red' : 'green')}
            ${gestaoCardMetrica('Taxa de erro', taxaErro + '%', toneErro)}
        </div>

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            Uso, licenciamento e canais
            ${gestaoInfoIcone('Acessos e mensagens de WhatsApp usam o período selecionado. Licenças vencendo olha sempre os PRÓXIMOS 7 dias (janela pra frente, independente do período histórico escolhido acima).')}
        </h2>
        <div class="grid grid-cols-3 gap-3 mb-6">
            ${gestaoCardMetrica('Acessos (período)', s.acessos_periodo ?? 0)}
            ${gestaoCardMetrica('Mensagens WhatsApp (período)', s.whatsapp_mensagens_periodo ?? 0)}
            ${gestaoCardMetrica('Licenças vencendo (próx. 7d)', s.licencas_vencendo_7d ?? 0, Number(s.licencas_vencendo_7d) > 0 ? 'amber' : 'green')}
        </div>

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            IA — custo estimado por produto e modelo (período selecionado)
            ${gestaoInfoIcone('Custo = tokens de entrada/saída (ia_eventos_log) × preço por modelo (gestao.ia_precos_modelo, tabela editável — atualizar quando o provedor mudar preço). Em USD, moeda de cobrança da Anthropic/Google. Uma linha com chamadas > 0 e tokens = 0 significa que aquele modelo ainda não grava tokens (hoje é o caso do Gemini/voz) — o custo real fica acima do total mostrado enquanto isso não for corrigido no bot.')}
        </h2>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
            ${gestaoCardMetrica('Chamadas de IA', fmtNum(totalChamadas))}
            ${gestaoCardMetrica('Tokens de entrada', fmtNum(totalTokIn))}
            ${gestaoCardMetrica('Tokens de saída', fmtNum(totalTokOut))}
            ${gestaoCardMetrica('Custo total estimado', fmtUsd(totalCusto))}
        </div>
        <div class="overflow-x-auto mb-6 rounded-xl border-2" style="border-color:var(--line)">
            <table class="w-full text-xs" style="border-collapse:separate;border-spacing:0">
                <thead>
                    <tr style="background:var(--paper)">
                        <th class="p-2 text-left" style="color:var(--sage)">Produto</th>
                        <th class="p-2 text-left" style="color:var(--sage)">Modelo</th>
                        <th class="p-2 text-right" style="color:var(--sage)">Chamadas</th>
                        <th class="p-2 text-right" style="color:var(--sage)">Tokens entrada</th>
                        <th class="p-2 text-right" style="color:var(--sage)">Tokens saída</th>
                        <th class="p-2 text-right" style="color:var(--sage)">Custo (USD)</th>
                    </tr>
                </thead>
                <tbody>
                    ${linhasIa.map(l => `
                        <tr class="border-t" style="border-color:var(--line)">
                            <td class="p-2" style="color:var(--ink)">${l.produto}</td>
                            <td class="p-2" style="color:var(--sage)">${l.modelo}</td>
                            <td class="p-2 text-right" style="color:var(--ink)">${fmtNum(l.chamadas)}</td>
                            <td class="p-2 text-right" style="color:var(--ink)">${fmtNum(l.tokens_entrada)}</td>
                            <td class="p-2 text-right" style="color:var(--ink)">${fmtNum(l.tokens_saida)}</td>
                            <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtUsd(l.custo_estimado_usd)}</td>
                        </tr>
                    `).join('') || `<tr><td colspan="6" class="p-4 text-center" style="color:var(--sage)">Sem chamadas de IA no período/filtro selecionado.</td></tr>`}
                </tbody>
                ${linhasIa.length > 0 ? `
                    <tfoot>
                        <tr class="border-t-2" style="border-color:var(--line);background:var(--paper)">
                            <td class="p-2 font-bold" style="color:var(--ink)" colspan="2">Total</td>
                            <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtNum(totalChamadas)}</td>
                            <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtNum(totalTokIn)}</td>
                            <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtNum(totalTokOut)}</td>
                            <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtUsd(totalCusto)}</td>
                        </tr>
                    </tfoot>
                ` : ''}
            </table>
        </div>

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            IA — erros agrupados (funcionalidade, canal, modelo, motivo)
            ${gestaoInfoIcone('Mesma fonte de "Erros de IA" acima (ia_eventos_log, resultado=erro), agrupada por funcionalidade + canal + modelo + motivo (detalhe->>motivo) pra achar padrão sem precisar rodar SQL — ex.: 1 funcionalidade específica falhando muito num canal só. "Comportamento parado" no Cockpit usa a mesma tabela, mas olha só as últimas 24h e 3 erros seguidos por funcionalidade+canal — aqui é o agrupado do período inteiro selecionado.')}
        </h2>
        ${!erroDisponivel ? `
            <div class="p-4 rounded-xl border-2 mb-6" style="border-color:var(--line);background:var(--paper)">
                <p class="text-xs" style="color:var(--sage)">Não disponível — a função gestao.fn_saude_erros_agrupados() não existe neste ambiente.</p>
            </div>
        ` : `
            <div class="overflow-x-auto mb-6 rounded-xl border-2" style="border-color:var(--line)">
                <table class="w-full text-xs" style="border-collapse:separate;border-spacing:0">
                    <thead>
                        <tr style="background:var(--paper)">
                            <th class="p-2 text-left" style="color:var(--sage)">Funcionalidade</th>
                            <th class="p-2 text-left" style="color:var(--sage)">Canal</th>
                            <th class="p-2 text-left" style="color:var(--sage)">Modelo</th>
                            <th class="p-2 text-left" style="color:var(--sage)">Motivo</th>
                            <th class="p-2 text-right" style="color:var(--sage)">Ocorrências</th>
                            <th class="p-2 text-left" style="color:var(--sage)">Última ocorrência</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${linhasErros.map(l => `
                            <tr class="border-t" style="border-color:var(--line)">
                                <td class="p-2" style="color:var(--ink)">${l.funcionalidade ?? '—'}</td>
                                <td class="p-2" style="color:var(--sage)">${l.canal ?? '—'}</td>
                                <td class="p-2" style="color:var(--sage)">${l.modelo ?? '—'}</td>
                                <td class="p-2" style="color:var(--ink)">${l.motivo ?? '—'}</td>
                                <td class="p-2 text-right font-bold" style="color:var(--ink)">${fmtNum(l.ocorrencias)}</td>
                                <td class="p-2" style="color:var(--sage)">${l.ultima_ocorrencia ? new Date(l.ultima_ocorrencia).toLocaleString('pt-BR') : '—'}</td>
                            </tr>
                        `).join('') || `<tr><td colspan="6" class="p-4 text-center" style="color:var(--sage)">Sem erros de IA agrupados no período/filtro selecionado.</td></tr>`}
                    </tbody>
                </table>
            </div>
        `}

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            IA — real (registro imediato) × log de negócio
            ${gestaoInfoIcone('ia_chamadas_tentativas é gravada IMEDIATAMENTE após a resposta da Anthropic/Google voltar, antes de qualquer lógica de negócio — não depende do resto do fluxo terminar bem (ver HANDOFF_TOKENS_IA_2026-08-30.md). É a fonte mais confiável pra reconciliar com o Console da Anthropic. ia_eventos_log (tabela acima) é o log de negócio — contexto, funcionalidade, canal — e pode ficar pra trás se algo interromper o fluxo depois da chamada. "Diferença" = real menos log; positivo significa gasto real que o log de negócio ainda não capturou. Filtro de Pessoa não se aplica aqui (a tabela não guarda pessoa_id, só empresa).')}
        </h2>
        ${!comparativoDisponivel ? `
            <div class="p-4 rounded-xl border-2 mb-6" style="border-color:var(--line);background:var(--paper)">
                <p class="text-xs" style="color:var(--sage)">Não disponível — a migration ia_chamadas_tentativas ainda não foi aplicada neste ambiente, ou a função gestao.fn_saude_custo_ia_real() não existe.</p>
            </div>
        ` : `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                ${gestaoCardMetrica('Custo real (imediato)', fmtUsd(totalCustoReal))}
                ${gestaoCardMetrica('Custo no log de negócio', fmtUsd(totalCusto))}
                ${gestaoCardMetrica('Diferença', (diferencaTotal >= 0 ? '+' : '') + fmtUsd(diferencaTotal), Math.abs(diferencaTotal) < 0.005 ? 'green' : 'amber')}
            </div>
            <div class="overflow-x-auto mb-6 rounded-xl border-2" style="border-color:var(--line)">
                <table class="w-full text-xs" style="border-collapse:separate;border-spacing:0">
                    <thead>
                        <tr style="background:var(--paper)">
                            <th class="p-2 text-left" style="color:var(--sage)">Produto</th>
                            <th class="p-2 text-left" style="color:var(--sage)">Modelo</th>
                            <th class="p-2 text-right" style="color:var(--sage)">Chamadas (real)</th>
                            <th class="p-2 text-right" style="color:var(--sage)">Custo real</th>
                            <th class="p-2 text-right" style="color:var(--sage)">Custo no log</th>
                            <th class="p-2 text-right" style="color:var(--sage)">Diferença</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${todasAsChaves.map(chave => {
                            const real = porChaveReal.get(chave);
                            const log = porChaveLog.get(chave);
                            const [produto, modelo] = chave.split('|');
                            const custoRealLinha = Number(real?.custo_estimado_usd || 0);
                            const custoLogLinha = Number(log?.custo_estimado_usd || 0);
                            const diffLinha = custoRealLinha - custoLogLinha;
                            const corDiff = Math.abs(diffLinha) < 0.005 ? 'var(--success)' : 'var(--warning)';
                            return `
                                <tr class="border-t" style="border-color:var(--line)">
                                    <td class="p-2" style="color:var(--ink)">${produto}</td>
                                    <td class="p-2" style="color:var(--sage)">${modelo}</td>
                                    <td class="p-2 text-right" style="color:var(--ink)">${real ? fmtNum(real.chamadas) : '—'}</td>
                                    <td class="p-2 text-right" style="color:var(--ink)">${real ? fmtUsd(custoRealLinha) : '—'}</td>
                                    <td class="p-2 text-right" style="color:var(--ink)">${log ? fmtUsd(custoLogLinha) : '—'}</td>
                                    <td class="p-2 text-right font-bold" style="color:${corDiff}">${(diffLinha >= 0 ? '+' : '') + fmtUsd(diffLinha)}</td>
                                </tr>
                            `;
                        }).join('') || `<tr><td colspan="6" class="p-4 text-center" style="color:var(--sage)">Sem chamadas registradas em nenhuma das 2 fontes, no período/filtro selecionado.</td></tr>`}
                    </tbody>
                </table>
            </div>
        `}
            ${gestaoInfoIcone('Bytes/arquivos de documentos ativos no Cofre criados no período (public.cofre_documentos).')}
        </h2>
        <div class="grid grid-cols-2 gap-3 mb-6">
            ${gestaoCardMetrica('Arquivos no Storage', s.storage_arquivos ?? 0)}
            ${gestaoCardMetrica('Bytes no Storage', gestaoFormatarBytes(s.storage_bytes))}
        </div>

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            Funções mais usadas (período selecionado)
            ${gestaoInfoIcone('Frequência de log — quantas vezes cada ação apareceu, não consumo-vs-limite. Pra ver o detalhe de uma empresa específica, abra a ficha dela em Empresas.')}
        </h2>
        <div class="grid md:grid-cols-2 gap-6 mb-6">
            <div>
                <p class="text-[10px] font-bold uppercase mb-2" style="color:var(--sage)">App (log_acessos)</p>
                <div class="space-y-2">
                    ${(topApp || []).map(a => gestaoBarra(a.acao, a.qtd, maiorApp)).join('') || `<p class="text-sm" style="color:var(--sage)">Sem ações registradas no período.</p>`}
                </div>
            </div>
            <div>
                <p class="text-[10px] font-bold uppercase mb-2" style="color:var(--sage)">Bot (ia_eventos_log)</p>
                <div class="space-y-2">
                    ${(topBot || []).map(b => gestaoBarra(b.funcionalidade, b.qtd, maiorBot)).join('') || `<p class="text-sm" style="color:var(--sage)">Sem eventos registrados no período.</p>`}
                </div>
            </div>
        </div>

        <h2 class="text-sm font-extrabold mb-3 flex items-center" style="color:var(--ink)">
            Navegação no app (período selecionado)
            ${gestaoInfoIcone('Quantas vezes cada tela, painel ou explicação foi aberto. Só o código da tela é guardado, nunca nome de pessoa ou de bem. Não entra nas contagens de uso das outras telas.')}
        </h2>
        <div class="grid md:grid-cols-2 gap-6 mb-6">
            ${[['Telas e painéis mais abertos', topTelas, e7], ['Explicações mais abertas', topAjuda, e8]].map(([titulo, linhas, erro]) => `
            <div>
                <p class="text-[10px] font-bold uppercase mb-2" style="color:var(--sage)">${titulo}</p>
                <div class="space-y-2">
                    ${(linhas || []).map(l => gestaoBarra(pmEsc(l.acao), l.qtd, Math.max(1, ...linhas.map(x => Number(x.qtd))))).join('') || `<p class="text-sm" style="color:var(--sage)">${erro ? 'Leitura indisponível agora.' : 'Sem registros no período.'}</p>`}
                </div>
            </div>`).join('')}
        </div>

        <div class="p-4 rounded-xl border-2" style="border-color:var(--line);background:var(--paper)">
            <p class="text-xs font-bold mb-1" style="color:var(--ink)">Infraestrutura — não disponível</p>
            <p class="text-xs" style="color:var(--sage)">Erros de Edge Functions e status de serviços (Supabase, WhatsApp Cloud API, GitHub Pages) ainda não têm fonte de dado no banco, com 1 exceção: capturar-indicadores grava seu próprio log de sucesso/falha (seção "Captura de indicadores" no topo desta tela, desde 22/09/2026). Pra ampliar isso pras demais functions, precisaria de integração com a Management API do Supabase ou do mesmo padrão de log replicado em cada uma — nenhuma das duas existe hoje pras outras, então nada é mostrado aqui em vez de um número inventado.</p>
        </div>
    `;
}
