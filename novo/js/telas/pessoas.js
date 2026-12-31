// VERSÃO: v1.2.0 (31/12/2026)
import { enviarLinkDeSenha, gravar, ler } from '../banco.js';
import { FILTROS, PERFIS, achou, acoes, mesmosLogins, nomePerfil, passa, pendencias, ultimoAdmin, usouEmOutra } from '../acessos.js';
import { porEmpresa } from '../navegacao.js';
import { diaLocal } from '../sessoes.js';
import { $, avisar, ddmm, esc, espera, falha, plural } from '../ui.js';
import { avisosDaPessoa } from './ficha.js';

let lista = [];
let meuLogin = null;
let filtro = 'todas';
let busca = '';
const abertas = new Set();
const ACOES = { link: 'Enviar link de senha', ligar: 'Ligar a um login', trocar: 'Trocar o login', tirar: 'Tirar o acesso' };
const SOLTOS = 'Logins sem cadastro';

// com o ano: o último acesso pode ser antigo
const em = (d) => { const x = diaLocal(d); return `em ${ddmm(x)}/${x.slice(0, 4)}`; };
const chave = (p) => p.pessoa_id || p.login_id;
const entrou = (p) => (p.login_ultimo ? `Último acesso ${em(p.login_ultimo)}` : usouEmOutra(p, lista) ? 'Ainda não entrou nesta empresa' : 'Nunca entrou');

const linha = (p) => {
  const pend = pendencias(p, lista);
  const etiqueta = pend.length ? ['atencao', 'Conferir'] : p.login_id ? ['ok', 'Com login'] : ['', 'Sem login'];
  return `<li class="pessoa"><button class="nome" data-a="pessoa" data-p="${esc(chave(p))}">${esc(p.nome || p.login_email)}<small>${p.pessoa_id ? esc(nomePerfil(p.perfil)) : 'Sem empresa'}. ${p.login_id ? entrou(p) : 'Não entra no app'}${pend.length ? `. ${esc(pend.filter((x) => x !== 'Nunca entrou').join('. '))}` : ''}</small></button>
    <span class="etiqueta ${etiqueta[0]}">${etiqueta[1]}</span></li>`;
};

function grupos() {
  const l = lista.filter((p) => passa(p, filtro, lista) && achou(p, busca));
  if (!l.length) return '<p>Ninguém neste filtro.</p>';
  const tudoAberto = filtro === 'conferir' || Boolean(busca);
  return `<div class="secoes">${porEmpresa(l, (p) => p.nome_empresa || SOLTOS).map(([e, g]) => `<details class="secao" data-emp="${esc(e)}"${tudoAberto || abertas.has(e) ? ' open' : ''}><summary><h2>${esc(e)}</h2><b>${g.length}</b></summary><div><ul class="lista">${g.map(linha).join('')}</ul></div></details>`).join('')}</div>`;
}

function pintar(alvo) {
  const n = lista.filter((p) => passa(p, 'conferir', lista)).length;
  const logins = new Set(lista.filter((p) => p.login_id).map((p) => p.login_id)).size;
  alvo.innerHTML = `<h1>${n ? `${n} para conferir` : 'Acessos em ordem'}</h1>
    <p class="abre">${plural(lista.filter((p) => p.pessoa_id).length, 'cadastro', 'cadastros')} e ${plural(logins, 'login', 'logins')}. A mesma pessoa pode ter um cadastro em cada empresa.</p>
    <div class="fichas" role="group" aria-label="Filtro">${Object.entries(FILTROS).map(([k, t]) => `<button data-a="filtro" data-p="${k}" aria-pressed="${k === filtro}">${t} ${lista.filter((p) => passa(p, k, lista)).length}</button>`).join('')}</div>
    <p><input type="search" id="busca-pessoa" value="${esc(busca)}" placeholder="Nome, empresa ou e-mail" aria-label="Buscar pessoa"></p>
    <div id="grupos">${grupos()}</div>`;
  $('#busca-pessoa', alvo).addEventListener('input', (ev) => { busca = ev.target.value; $('#grupos', alvo).innerHTML = grupos(); });
}

// Lembra as empresas abertas enquanto o console está na tela; busca e "Conferir" abrem tudo sem mexer nisso.
document.addEventListener('toggle', (ev) => {
  const { emp } = ev.target.dataset ?? {};
  if (emp && !busca && filtro !== 'conferir') abertas[ev.target.open ? 'add' : 'delete'](emp);
}, true);

const buscar = async () => { lista = await ler('fn_lista_pessoas', { p_logins_soltos: true }); };

export async function telaPessoas(alvo, eu, aindaAqui) {
  meuLogin = eu.id;
  alvo.innerHTML = `<h1>Pessoas</h1>${espera('Lendo')}`;
  try { await buscar(); if (aindaAqui()) pintar(alvo); } catch (e) { if (aindaAqui()) alvo.innerHTML = `<h1>Pessoas</h1>${falha('as pessoas', e)}`; }
}

function janela(html, aoFechar) {
  const d = $('#janela');
  d.onclose = null;
  if (d.open) d.close();
  d.innerHTML = html;
  d.returnValue = '';
  d.onclose = () => aoFechar?.(d.returnValue, d);
  d.showModal();
  return d;
}

function abrir(p) {
  const pend = pendencias(p, lista);
  const outros = mesmosLogins(lista, p).filter((x) => x.pessoa_id && x.pessoa_id !== p.pessoa_id);
  const pode = acoes(p, meuLogin);
  const porque = !p.pessoa_id ? 'Para usar este login, abra a pessoa na empresa dela e escolha Ligar a um login.'
    : p.login_id === meuLogin ? 'Este é o seu próprio acesso: não muda por aqui.' : pode.length ? '' : 'Cadastro da equipe Raiz: não muda por aqui.';
  const d = janela(`<h2 id="j-t">${esc(p.nome || p.login_email)}</h2><p>${esc(p.nome_empresa || 'Sem empresa')}</p>
    ${pend.length ? `<p class="onde"><b>Conferir:</b> ${esc(pend.join('. '))}.</p>` : ''}
    <ul class="simples">${p.pessoa_id ? `<li>Perfil: ${esc(nomePerfil(p.perfil))}</li><li>E-mail do cadastro: ${esc(p.email || 'nenhum')}</li><li>WhatsApp: ${esc(p.whatsapp || 'nenhum')}</li>` : ''}
    <li>Login: ${esc(p.login_email || 'não tem')}</li>${p.login_id ? `<li>${entrou(p)}. Login criado ${em(p.login_criado_em)}</li>` : ''}</ul>
    ${outros.length ? `<h3 class="tambem">Também entra em</h3><ul class="simples">${outros.map((x) => `<li>${esc(x.nome_empresa)}, ${esc(nomePerfil(x.perfil))}</li>`).join('')}</ul>` : ''}
    ${pode.length ? `<div class="fichas">${pode.map((k) => `<button data-a="acesso" data-k2="${k}" data-p="${esc(p.pessoa_id)}"${k === 'tirar' ? ' class="perigo"' : ''}>${ACOES[k]}</button>`).join('')}</div>` : ''}
    ${porque ? `<p class="apoio">${porque}</p>` : ''}
    ${p.pessoa_id ? '<details class="secao" id="robo-pessoa"><summary><h2>Avisos do robô</h2></summary><div></div></details>' : ''}
    <form method="dialog" class="pe"><button>Fechar</button></form>`);
  $('#robo-pessoa', d)?.addEventListener('toggle', (ev) => avisosDaPessoa(p, $('div', ev.target)), { once: true });
}

async function concluir(alvo, texto) {
  try { await buscar(); pintar(alvo); } catch { texto += ' Não consegui reler a lista.'; }
  avisar(texto);
}

function enviarLink(p, alvo) {
  janela(`<h2 id="j-t">${ACOES.link}</h2><p>${esc(p.nome)} recebe um e-mail para criar uma senha nova. A senha atual segue valendo até lá.</p>
    <ul class="simples"><li>Vai para: <b>${esc(p.login_email)}</b></li></ul>
    <form method="dialog" class="pe"><button class="principal" value="ok">Enviar</button><button value="x">Cancelar</button></form>`, async (v) => {
    if (v !== 'ok') return;
    try { await enviarLinkDeSenha(p.login_email); } catch (e) { avisar(e.message); return; }
    try { await gravar('fn_pessoa_login_ajustar', { p_pessoa_id: p.pessoa_id, p_acao: 'link_enviado' }); avisar('Link enviado.'); } catch { avisar('Link enviado, mas o registro falhou.'); }
  });
}

function mudarLogin(p, acao, alvo) {
  const perfil = PERFIS[p.perfil] ? p.perfil : 'consulta';
  janela(`<h2 id="j-t">${ACOES[acao]}</h2><p><b>${esc(p.nome)}</b>, ${esc(p.nome_empresa)}</p>
    ${acao === 'trocar' ? `<p>Hoje entra com <b>${esc(p.login_email)}</b>. Esse login perde o acesso a esta empresa na hora.</p>` : '<p>Use o e-mail de um login que já existe no Raiz.</p>'}
    <form method="dialog"><label class="campo" for="l-email">E-mail do login${acao === 'trocar' ? ' certo' : ''}</label><input id="l-email" type="email" required autocomplete="off" value="${esc(p.email && p.email !== p.login_email ? p.email : '')}">
    <label class="campo" for="l-perfil">Perfil nesta empresa</label><select id="l-perfil">${Object.entries(PERFIS).map(([k, t]) => `<option value="${k}"${k === perfil ? ' selected' : ''}>${t}</option>`).join('')}</select>
    ${acao === 'trocar' ? '<label class="campo" for="l-motivo">Motivo</label><input id="l-motivo" maxlength="120" required placeholder="Fica no registro">' : ''}
    <div class="pe"><button class="principal" value="ok">${ACOES[acao]}</button><button value="x" formnovalidate>Cancelar</button></div></form>`, async (v, d) => {
    if (v !== 'ok') return;
    try {
      const r = await gravar('fn_pessoa_login_ajustar', { p_pessoa_id: p.pessoa_id, p_acao: acao, p_email: $('#l-email', d).value.trim(), p_perfil: $('#l-perfil', d).value, p_motivo: $('#l-motivo', d)?.value.trim() || null });
      await concluir(alvo, r.mensagem);
    } catch (e) { avisar(`Nada mudou. ${e.message}`); }
  });
}

function tirar(p, alvo) {
  janela(`<h2 id="j-t">${ACOES.tirar}</h2><p><b>${esc(p.nome)}</b>, ${esc(p.nome_empresa)}</p>
    <p>O login <b>${esc(p.login_email)}</b> deixa de abrir esta empresa na hora. O cadastro continua, e dá para ligar de novo.</p>
    ${ultimoAdmin(lista, p) ? '<p class="onde"><b>Atenção:</b> é o único administrador com login nesta empresa.</p>' : ''}
    <form method="dialog"><label class="campo" for="l-motivo">Motivo</label><input id="l-motivo" maxlength="120" required placeholder="Fica no registro">
    <div class="pe"><button class="perigo" value="ok">${ACOES.tirar}</button><button value="x" formnovalidate>Cancelar</button></div></form>`, async (v, d) => {
    if (v !== 'ok') return;
    try {
      const r = await gravar('fn_pessoa_login_ajustar', { p_pessoa_id: p.pessoa_id, p_acao: 'tirar', p_motivo: $('#l-motivo', d).value.trim() });
      await concluir(alvo, r.mensagem);
    } catch (e) { avisar(`Nada mudou. ${e.message}`); }
  });
}

export function acaoPessoas(alvo, el) {
  const { a, p, k2 } = el.dataset;
  if (a === 'filtro') { filtro = p; pintar(alvo); return; }
  const quem = lista.find((x) => chave(x) === p);
  if (!quem) return;
  if (a === 'pessoa') abrir(quem);
  else if (a === 'acesso') { if (k2 === 'link') enviarLink(quem, alvo); else if (k2 === 'tirar') tirar(quem, alvo); else mudarLogin(quem, k2, alvo); }
}
