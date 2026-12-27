// VERSÃO: v1.1.0 (27/12/2026)
import { cliente, entrar, quemSou, sair } from './banco.js';
import { esquecer } from './uso-dados.js';
import { levarAoClaude, telaHoje } from './telas/hoje.js';
import { acaoUso, telaUso } from './telas/uso.js';
import { $ } from './ui.js';

const TELAS = { hoje: telaHoje, uso: telaUso };
let eu = null;
let vez = 0;

const telaAtual = () => (location.hash.slice(1) in TELAS ? location.hash.slice(1) : 'hoje');

function abrir() {
  const nome = telaAtual();
  const minha = ++vez;
  for (const b of document.querySelectorAll('nav [data-k]')) b.toggleAttribute('aria-current', b.dataset.k === nome);
  scrollTo(0, 0);
  TELAS[nome]($('#tela'), eu, () => minha === vez);
}

function mostrarLogin(texto = '') {
  eu = null;
  vez++;
  $('#tela').replaceChildren();
  $('#console').hidden = true;
  $('#login').hidden = false;
  $('#recado').textContent = texto;
}

async function conferir() {
  try {
    const q = await quemSou();
    if (!q) return mostrarLogin();
    if (!q.liberado) { await sair(); return mostrarLogin('Este login não tem acesso ao console.'); }
    eu = q;
    $('#login').hidden = true;
    $('#console').hidden = false;
    abrir();
  } catch (e) { mostrarLogin(e.message); }
}

$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const b = $('#entrar');
  b.disabled = true;
  $('#recado').textContent = 'Entrando.';
  try {
    await entrar($('#email').value.trim(), $('#senha').value);
    $('#senha').value = '';
    await conferir();
  } catch (e) { $('#recado').textContent = e.message; } finally { b.disabled = false; }
});

document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  const { a, k, i } = el.dataset;
  if (a === 'ir') location.hash = k;
  else if (a === 'levar') levarAoClaude(Number(i));
  else if (a === 'atualizar') { esquecer(); abrir(); } else if (a === 'sair') { await sair(); esquecer(); mostrarLogin(); } else acaoUso($('#tela'), el);
});
document.addEventListener('change', (ev) => { if (ev.target.dataset.f) acaoUso($('#tela'), ev.target); });
document.addEventListener('recarregar', abrir);
window.addEventListener('hashchange', () => { if (eu) abrir(); });
cliente.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT' && eu) { esquecer(); mostrarLogin('Sua sessão terminou. Entre de novo.'); } });
conferir();
