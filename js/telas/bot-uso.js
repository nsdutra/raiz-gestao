// ============================================================================
// js/telas/bot-uso.js — Raiz Gestão
// Versão: 0.13.0 · 29/11/2026
//
// v0.13.0 (29/11/2026, sessão 20261129-0829-avisos-entrega, demanda 9ebcc7f2; ficha aprovada pelo Nicola 29/11 08:29) — AVISOS DO
// RAIZ: os cartões do topo ganham "Avisos entregues", "Avisos lidos" e "Falhas de entrega" do período (gestao.fn_avisos_entrega),
// e no detalhe cada "Bot enviou" mostra se foi enviado, entregue, lido ou falhou (com o motivo) e se a pessoa respondeu em até
// 24h. "Lido" só chega de quem deixa a confirmação de leitura ligada; vale para os avisos a partir de 29/11.
// Versão anterior: v0.12.0
//
// v0.12.0 (02/10/2026, sessão 20261002-1329-adocao-atividade, plano aprovado
// pelo Nicola) — o detalhe de mensagens ganha filtros de Pessoa, Dia e Origem
// e separa "Enviados pelo bot" (alertas, pedidos de documento, cobranças — o
// bot que iniciou) de "Conversas" (o que a pessoa escreveu ou falou). Fonte:
// gestao.fn_bot_eventos (substitui fn_bot_uso_detalhe nesta tela). Novo atalho
// "Ver todas as mensagens" abre o detalhe sem escolher empresa. Ainda não dá
// para saber se o envio foi lido no WhatsApp (demanda própria).
//
// Versão anterior: v0.11.0
//
// v0.11.0 — BUG CORRIGIDO: selecionar "Por semana" (ou "Por mês") com o
// filtro de período ainda em "Últimos 7 dias" (o mais curto do <select>)
// dava só 1-2 semanas no gráfico — parecia travado "na semana em
// andamento", mesmo a RPC (fn_bot_uso_serie) agrupando certo por
// date_trunc('week', ...). Causa: os dois filtros (dias × granularidade)
// são independentes; um período de 7 dias simplesmente não CABE mais de
// ~1-2 semanas pra agrupar, não importa o que a função devolve. Corrigido
// em buMudarFiltro(): trocar a granularidade pra "semana" ou "mês" agora
// auto-ajusta o período pra um mínimo que garanta várias barras (90 dias
// pra semana, 365 pra mês) SE o período atual for menor que isso — nunca
// diminui um período maior que a pessoa já tenha escolhido.
//
// v0.10.0 (NOVO) — painel de uso do bot do WhatsApp, pedido em 23/08/2026:
// usuários por empresa, funções mais usadas, uso por dia/semana/mês/geral,
// filtro por menu/voz/pró-ativo, e detalhe (quem recebeu, quando, qual
// empresa). Usa gestao_fase5_correcoes_bot_uso_v1.sql:
//   fn_bot_uso_resumo / fn_bot_uso_funcionalidades / fn_bot_uso_serie / fn_bot_uso_detalhe
//
// PENDÊNCIA CONHECIDA (documentada, não escondida): o filtro de
// menu/voz/livre/proativo só tem dado a partir do primeiro deploy do bot
// que gravar ia_eventos_log.tipo_interacao — o código do bot ainda não foi
// ajustado pra isso (fora do escopo desta rodada, que foi só Gestão). Até
// lá "Todos os tipos" mostra tudo normalmente, mas os outros filtros vêm
// vazios. A tela avisa isso em vez de fingir que funciona.
// ============================================================================

const BU_TIPOS = [
    { id: '', label: 'Todos os tipos' },
    { id: 'menu', label: 'Menu' },
    { id: 'voz', label: 'Voz' },
    { id: 'livre', label: 'Texto livre' },
    { id: 'proativo', label: 'Pró-ativo' }
];
const BU_GRANULARIDADES = [
    { id: 'dia', label: 'Por dia' },
    { id: 'semana', label: 'Por semana' },
    { id: 'mes', label: 'Por mês' }
];

let buDias = 30;
let buTipoInteracao = '';
let buClienteId = '';
let buGranularidade = 'dia';
let buDetalheClienteId = null; // v0.12.0 — empresa do detalhe aberto (null = todas)
let buPessoas = [];            // v0.12.0 — gestao.fn_lista_pessoas, pro filtro de Pessoa
let buEmpresas = []; // {id, nome_empresa} — carregado uma vez por sessão da tela

async function telaBotUsoInit() {
    const area = document.getElementById('area-conteudo');
    area.innerHTML = `<p class="text-sm" style="color:var(--sage)">Carregando Bot · Uso...</p>`;

    if (buEmpresas.length === 0) {
        const { data, error } = await dbAuth.from('clientes').select('id, nome_empresa').order('nome_empresa');
        if (error) { gestaoErro(error.message); return; }
        buEmpresas = data || [];
    }

    area.innerHTML = `
        <div class="mb-4">
            <h1 class="text-lg font-extrabold flex items-center" style="color:var(--ink)">
                Bot · Uso
                ${gestaoInfoIcone('Fonte: public.ia_eventos_log — todo evento de IA (menu, voz, texto livre ou mensagem pró-ativa) do bot do WhatsApp grava uma linha aqui.')}
            </h1>
            <p class="text-xs mt-0.5" style="color:var(--sage)">Uso por empresa, funcionalidades mais acionadas e volume ao longo do tempo.</p>
        </div>

        <div id="bu-aviso-tipo" class="hidden mb-4 p-3 rounded-xl border-2 text-xs" style="border-color:var(--warning);background:var(--warning-bg,#fff7ed);color:var(--warning)"></div>

        <div class="flex flex-wrap gap-2 mb-5">
            <select id="bu-filtro-dias" onchange="buMudarFiltro()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                <option value="7">Últimos 7 dias</option>
                <option value="30" selected>Últimos 30 dias</option>
                <option value="90">Últimos 90 dias</option>
                <option value="365">Últimos 12 meses</option>
            </select>
            <select id="bu-filtro-tipo" onchange="buMudarFiltro()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                ${BU_TIPOS.map(t => `<option value="${t.id}">${t.label}</option>`).join('')}
            </select>
            <select id="bu-filtro-empresa" onchange="buMudarFiltro()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                <option value="">Todas as empresas</option>
                ${buEmpresas.map(e => `<option value="${e.id}">${pmEsc(e.nome_empresa)}</option>`).join('')}
            </select>
            <select id="bu-filtro-granularidade" onchange="buMudarFiltro()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                ${BU_GRANULARIDADES.map(g => `<option value="${g.id}">${g.label}</option>`).join('')}
            </select>
        </div>

        <div id="bu-cards" class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6"></div>

        <h2 class="text-sm font-extrabold mb-3" style="color:var(--ink)">Volume ao longo do tempo</h2>
        <div id="bu-serie" class="space-y-2 mb-6"></div>

        <div class="grid md:grid-cols-2 gap-6">
            <div>
                <div class="flex items-center justify-between mb-3">
                    <h2 class="text-sm font-extrabold" style="color:var(--ink)">Por empresa</h2>
                    <button onclick="buAbrirDetalhe(null, 'Todas as empresas')" class="text-xs font-bold" style="color:var(--pine)">Ver todas as mensagens ›</button>
                </div>
                <div id="bu-empresas" class="space-y-2"></div>
            </div>
            <div>
                <h2 class="text-sm font-extrabold mb-3" style="color:var(--ink)">Funcionalidades mais usadas</h2>
                <div id="bu-funcionalidades" class="space-y-2"></div>
            </div>
        </div>

        <div id="bu-detalhe-wrap" class="mt-6 hidden">
            <div class="flex items-center justify-between mb-3">
                <h2 class="text-sm font-extrabold" style="color:var(--ink)">Mensagens — <span id="bu-detalhe-titulo"></span></h2>
                <button onclick="buFecharDetalhe()" class="text-xs font-bold" style="color:var(--pine)">Fechar ✕</button>
            </div>
            <div class="flex flex-wrap gap-2 mb-3 items-end">
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Pessoa</span>
                    <select id="bu-det-pessoa" onchange="buCarregarDetalhe()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line);min-width:160px">
                        <option value="">Todas as pessoas</option>
                    </select>
                </label>
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Dia (opcional)</span>
                    <input id="bu-det-dia" type="date" onchange="buCarregarDetalhe()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                </label>
                <label class="flex flex-col gap-1">
                    <span class="text-[10px] font-bold uppercase" style="color:var(--sage)">Origem</span>
                    <select id="bu-det-origem" onchange="buCarregarDetalhe()" class="text-xs font-bold p-2 rounded-lg border-2" style="border-color:var(--line)">
                        <option value="">Tudo</option>
                        <option value="enviado">Enviados pelo bot</option>
                        <option value="conversa">Conversas (a pessoa escreveu)</option>
                    </select>
                </label>
            </div>
            <div id="bu-detalhe-resumo" class="text-[11px] mb-2" style="color:var(--sage)"></div>
            <div id="bu-detalhe-lista" class="space-y-1.5"></div>
        </div>
    `;

    buCarregar();
}

// Período mínimo (em dias) pra cada granularidade mostrar várias barras de
// verdade — abaixo disso, "por semana"/"por mês" vira essencialmente 1
// barra, o que parece bug mesmo sem ser (ver changelog v0.11.0 no topo).
const BU_DIAS_MINIMO_POR_GRANULARIDADE = { semana: 90, mes: 365 };

function buMudarFiltro() {
    buTipoInteracao = document.getElementById('bu-filtro-tipo').value;
    buClienteId = document.getElementById('bu-filtro-empresa').value;
    buGranularidade = document.getElementById('bu-filtro-granularidade').value;

    const selDias = document.getElementById('bu-filtro-dias');
    buDias = Number(selDias.value);

    const minimo = BU_DIAS_MINIMO_POR_GRANULARIDADE[buGranularidade];
    if (minimo && buDias < minimo) {
        buDias = minimo;
        // Sobe o <select> também pro valor que passou a valer de verdade —
        // sem isso a pessoa veria "Últimos 7 dias" escrito enquanto a busca
        // já roda com 90/365, o que confundiria mais do que ajudaria.
        if ([...selDias.options].some(o => Number(o.value) === minimo)) {
            selDias.value = String(minimo);
        }
    }

    buCarregar();
}

async function buCarregar() {
    const pTipo = buTipoInteracao || null;
    const pCliente = buClienteId || null;

    const hojeAv = new Date();
    const avisosP = buLerAvisos(pCliente, null, buIsoDia(new Date(hojeAv.getTime() - (buDias - 1) * 86400000)), buIsoDia(hojeAv)); // v0.13.0
    const [
        { data: resumo, error: e1 },
        { data: funcs, error: e2 },
        { data: serie, error: e3 }
    ] = await Promise.all([
        dbAuth.schema('gestao').rpc('fn_bot_uso_resumo', { p_dias: buDias, p_cliente_id: pCliente, p_tipo_interacao: pTipo }),
        dbAuth.schema('gestao').rpc('fn_bot_uso_funcionalidades', { p_dias: buDias, p_cliente_id: pCliente, p_tipo_interacao: pTipo }),
        dbAuth.schema('gestao').rpc('fn_bot_uso_serie', { p_dias: buDias, p_granularidade: buGranularidade, p_cliente_id: pCliente, p_tipo_interacao: pTipo })
    ]);
    if (e1 || e2 || e3) { gestaoErro((e1 || e2 || e3).message); return; }

    // Aviso honesto: filtro de tipo ativo mas sem NENHUM dado classificado
    // ainda (coluna tipo_interacao existe mas o bot não grava nela até o
    // bot ser atualizado — ver cabeçalho do arquivo).
    const avisoEl = document.getElementById('bu-aviso-tipo');
    const totalGeral = (resumo || []).reduce((s, r) => s + Number(r.total_mensagens || 0), 0);
    if (buTipoInteracao && totalGeral === 0) {
        avisoEl.classList.remove('hidden');
        avisoEl.textContent = 'Sem dados para este tipo de interação ainda — o bot precisa ser atualizado para gravar "menu/voz/livre/proativo" em cada evento (pendência registrada no changelog v0.10.0, ainda não implementada no código do bot).';
    } else {
        avisoEl.classList.add('hidden');
    }

    const totalMsgs = (resumo || []).reduce((s, r) => s + Number(r.total_mensagens || 0), 0);
    const totalUsuarios = (resumo || []).reduce((s, r) => s + Number(r.usuarios_ativos || 0), 0);
    const totalErros = (resumo || []).reduce((s, r) => s + Number(r.erros || 0), 0);
    const taxaErroGeral = totalMsgs > 0 ? Math.round((totalErros / totalMsgs) * 1000) / 10 : 0;

    document.getElementById('bu-cards').innerHTML =
        gestaoCardMetrica('Mensagens', totalMsgs) +
        gestaoCardMetrica('Usuários ativos', totalUsuarios) +
        gestaoCardMetrica('Empresas com uso', (resumo || []).length) +
        gestaoCardMetrica('Taxa de erro', taxaErroGeral + '%', taxaErroGeral >= 10 ? 'red' : taxaErroGeral > 0 ? 'amber' : 'green');
    // v0.13.0 — avisos do Raiz (só os que têm registro de entrega, a partir de 29/11)
    const avisos = (await avisosP).filter(a => a.situacao !== 'sem_registro');
    if (avisos.length) {
        const ent = avisos.filter(a => a.situacao === 'entregue' || a.situacao === 'lido').length;
        const lid = avisos.filter(a => a.situacao === 'lido').length;
        const fal = avisos.filter(a => a.situacao === 'falhou').length;
        document.getElementById('bu-cards').innerHTML +=
            gestaoCardMetrica('Avisos entregues', `${ent}/${avisos.length}`) +
            gestaoCardMetrica('Avisos lidos', `${lid} (${Math.round(lid / avisos.length * 100)}%)`) +
            gestaoCardMetrica('Falhas de entrega', fal, fal ? 'red' : 'green');
    }

    const maiorSerie = Math.max(1, ...(serie || []).map(s => Number(s.total)));
    document.getElementById('bu-serie').innerHTML =
        (serie || []).map(s => gestaoBarra(buFormatarPeriodo(s.periodo, buGranularidade), s.total, maiorSerie)).join('')
        || `<p class="text-sm" style="color:var(--sage)">Sem eventos no período selecionado.</p>`;

    const maiorEmpresa = Math.max(1, ...(resumo || []).map(r => Number(r.total_mensagens)));
    document.getElementById('bu-empresas').innerHTML =
        (resumo || []).map(r => `
            <button onclick="buAbrirDetalhe('${r.cliente_id}','${pmEsc(r.empresa)}')" class="w-full text-left">
                ${gestaoBarra(`${r.empresa} (${r.usuarios_ativos} usuário${r.usuarios_ativos == 1 ? '' : 's'})`, r.total_mensagens, maiorEmpresa)}
            </button>
        `).join('') || `<p class="text-sm" style="color:var(--sage)">Sem uso registrado no período.</p>`;

    const maiorFunc = Math.max(1, ...(funcs || []).map(f => Number(f.total)));
    document.getElementById('bu-funcionalidades').innerHTML =
        (funcs || []).map(f => gestaoBarra(f.funcionalidade, f.total, maiorFunc)).join('')
        || `<p class="text-sm" style="color:var(--sage)">Sem eventos no período.</p>`;
}

function buFormatarPeriodo(dataISO, granularidade) {
    const d = new Date(dataISO + 'T00:00:00');
    if (granularidade === 'mes') return d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
    if (granularidade === 'semana') return 'sem. ' + d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

// v0.13.0 (9ebcc7f2) — situação de entrega dos avisos do período, para os cartões e para o detalhe
function buIsoDia(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
async function buLerAvisos(clienteId, pessoaId, inicio, fim) {
    const { data, error } = await dbAuth.schema('gestao').rpc('fn_avisos_entrega', {
        p_data_inicio: inicio, p_data_fim: fim, p_cliente_id: clienteId || null, p_pessoa_id: pessoaId || null
    });
    if (error) { console.warn('fn_avisos_entrega:', error.message); return []; }
    return data || [];
}
const BU_ENTREGA = {
    lido: ['✓✓ lido', 'var(--info)'], entregue: ['✓✓ entregue', 'var(--pine)'], enviado: ['✓ enviado', 'var(--sage)'],
    aguardando: ['aguardando o WhatsApp', 'var(--sage)'], falhou: ['⚠ falhou', 'var(--danger)'], sem_registro: ['sem registro de entrega', 'var(--sage)'],
};
function buSeloEntrega(a) {
    if (!a) return '';
    const [txt, cor] = BU_ENTREGA[a.situacao] || [a.situacao, 'var(--sage)'];
    const quando = a.situacao === 'lido' && a.lido_em ? ' ' + new Date(a.lido_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const motivo = a.situacao === 'falhou' && a.falha_motivo ? ': ' + pmEsc(a.falha_motivo) : '';
    return `<div style="color:${cor}">${txt}${quando}${motivo}${a.respondeu ? ' · respondeu' : ''}</div>`;
}

// --------------------------------------------------------------------------
// Drill-down: mensagens de uma empresa específica — quem, quando, o quê.
// --------------------------------------------------------------------------
async function buAbrirDetalhe(clienteId, nomeEmpresa) {
    const wrap = document.getElementById('bu-detalhe-wrap');
    wrap.classList.remove('hidden');
    document.getElementById('bu-detalhe-titulo').textContent = nomeEmpresa;
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    buDetalheClienteId = clienteId || null;

    // v0.12.0 — Pessoa: só as da empresa do detalhe (ou todas).
    if (!buPessoas.length) {
        const { data, error } = await dbAuth.schema('gestao').rpc('fn_lista_pessoas');
        if (!error) buPessoas = data || [];
    }
    const sel = document.getElementById('bu-det-pessoa');
    const opcoes = buPessoas.filter(p => !buDetalheClienteId || p.cliente_id === buDetalheClienteId);
    sel.innerHTML = `<option value="">Todas as pessoas</option>` +
        opcoes.map(p => `<option value="${p.pessoa_id}">${pmEsc(p.nome)}${buDetalheClienteId ? '' : ' · ' + pmEsc(p.nome_empresa)}</option>`).join('');
    buCarregarDetalhe();
}

async function buCarregarDetalhe() {
    const lista = document.getElementById('bu-detalhe-lista');
    lista.innerHTML = `<p class="text-xs" style="color:var(--sage)">Carregando...</p>`;
    const dia = document.getElementById('bu-det-dia').value || null;
    const hoje = new Date();
    const ini = new Date(hoje.getTime() - (buDias - 1) * 86400000);
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const { data, error } = await dbAuth.schema('gestao').rpc('fn_bot_eventos', {
        p_cliente_id: buDetalheClienteId,
        p_pessoa_id: document.getElementById('bu-det-pessoa').value || null,
        p_data_inicio: dia || iso(ini), p_data_fim: dia || iso(hoje),
        p_origem: document.getElementById('bu-det-origem').value || null,
        p_limite: 500
    });
    if (error) { lista.innerHTML = `<p class="text-xs" style="color:var(--danger)">Erro ao carregar: ${pmEsc(error.message)}</p>`; return; }

    const linhas = data || [];
    // v0.13.0 — casa cada "Bot enviou" com a situação de entrega (mesmo registro: pessoa + instante)
    const avisosDet = await buLerAvisos(buDetalheClienteId, document.getElementById('bu-det-pessoa').value || null, dia || iso(ini), dia || iso(hoje));
    const avisoDe = new Map(avisosDet.map(a => [`${a.pessoa_id}|${new Date(a.criado_em).getTime()}`, a]));
    const nEnv = linhas.filter(m => m.origem === 'enviado').length;
    document.getElementById('bu-detalhe-resumo').textContent =
        `${linhas.length} evento(s)${linhas.length === 500 ? ' (mostrando os 500 mais recentes)' : ''} · ${nEnv} enviado(s) pelo bot · ${linhas.length - nEnv} de conversa · ${dia ? 'dia ' + new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR') : 'últimos ' + buDias + ' dias'}`;

    lista.innerHTML = linhas.map(m => `
        <div class="flex items-center justify-between gap-3 p-2.5 rounded-lg border text-xs" style="border-color:var(--line);${m.origem === 'enviado' ? 'background:var(--info-bg,#eff6ff)' : ''}">
            <div class="min-w-0">
                <span class="text-[10px] font-bold uppercase" style="color:${m.origem === 'enviado' ? 'var(--info)' : 'var(--pine)'}">${m.origem === 'enviado' ? 'Bot enviou' : 'Conversa'}</span>
                <b style="color:var(--ink)"> ${pmEsc(m.pessoa_nome || 'Não identificado')}</b>
                <span style="color:var(--sage)"> · ${pmEsc(m.pessoa_whatsapp || '—')}${buDetalheClienteId ? '' : ' · ' + pmEsc(m.empresa)}</span>
                <div style="color:var(--sage)">${pmEsc(m.funcionalidade || '(sem funcionalidade)')}${m.titulo ? ' · ' + pmEsc(m.titulo) : ''}${m.tipo_interacao ? ' · ' + pmEsc(m.tipo_interacao) : ''}</div>
            </div>
            <div class="text-right flex-none">
                <div style="color:var(--ink)">${new Date(m.criado_em).toLocaleString('pt-BR')}</div>
                <div style="color:${m.resultado === 'erro' ? 'var(--danger)' : 'var(--sage)'}">${pmEsc(m.resultado || '')}</div>
                ${m.origem === 'enviado' ? buSeloEntrega(avisoDe.get(`${m.pessoa_id}|${new Date(m.criado_em).getTime()}`)) : ''}
            </div>
        </div>
    `).join('') || `<p class="text-xs" style="color:var(--sage)">Sem mensagens no período/filtro selecionado.</p>`;
}

function buFecharDetalhe() {
    document.getElementById('bu-detalhe-wrap').classList.add('hidden');
}
