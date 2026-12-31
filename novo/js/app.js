// VERSÃO: v1.9.0 (30/12/2026)
import { cliente, entrar, quemSou, sair } from './banco.js';
import { esquecer } from './uso-dados.js';
import { levarAoClaude, telaHoje } from './telas/hoje.js';
import { acaoUso, telaUso } from './telas/uso.js';
import { acaoEmpresas, telaEmpresas } from './telas/empresas.js';
import { acaoPessoas, telaPessoas } from './telas/pessoas.js';
import { acaoPlanos, telaPlanos } from './telas/planos.js';
import { acaoRegras, telaRegras } from './telas/regras.js';
import { acaoPlataforma, telaPlataforma } from './telas/plataforma.js';
import { acaoVendas, telaVendas } from './telas/vendas.js';
import { acaoCatalogos, telaCatalogos } from './telas/catalogos.js';
import { acaoDemandas, telaDemandas } from './telas/demandas.js';
import { $ } from './ui.js';

const TELAS = { hoje: telaHoje, uso: telaUso, empresas: telaEmpresas, pessoas: telaPessoas, planos: telaPlanos, regras: telaRegras, plataforma: telaPlataforma, vendas: telaVendas, catalogos: telaCatalogos, demandas: telaDemandas };
const ACOES = { empresas: acaoEmpresas, pessoas: acaoPessoas, planos: acaoPlanos, regras: acaoRegras, plataforma: acaoPlataforma, vendas: acaoVendas, catalogos: acaoCatalogos, demandas: acaoDemandas };
const agir = (el) => (ACOES[telaAtual()] ?? acaoUso)($('#tela'), el);
let eu = null;
let vez = 0;

const telaAtual = () => (location.hash.slice(1) in TELAS ? location.hash.slice(1) : 'hoje');

// No celular cabem cinco botões; os outros ficam em "Mais".
function mostrarMais(sim) {
  $('nav').classList.toggle('aberta', sim);
  $('#mais').setAttribute('aria-expanded', sim);
}

function abrir() {
  const nome = telaAtual();
  const minha = ++vez;
  for (const b of document.querySelectorAll('nav [data-k]')) b.toggleAttribute('aria-current', b.dataset.k === nome);
  mostrarMais(false);
  $('#mais').toggleAttribute('aria-current', !!$(`nav .extra[data-k="${nome}"]`));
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
  if (a === 'mais') { mostrarMais(!$('nav').classList.contains('aberta')); return; }
  mostrarMais(false);
  if (a === 'ir') location.hash = k;
  else if (a === 'levar') levarAoClaude(Number(i));
  else if (a === 'atualizar') { esquecer(); abrir(); } else if (a === 'sair') { await sair(); esquecer(); mostrarLogin(); } else agir(el);
});
document.addEventListener('change', (ev) => { if (ev.target.dataset.f) agir(ev.target); });
document.addEventListener('recarregar', abrir);
window.addEventListener('hashchange', () => { if (eu) abrir(); });
cliente.auth.onAuthStateChange((evento) => { if (evento === 'SIGNED_OUT' && eu) { esquecer(); mostrarLogin('Sua sessão terminou. Entre de novo.'); } });
// Aplicativo: o botão só aparece quando o navegador permite instalar.
let convite = null;
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); convite = ev; $('#instalar').hidden = false; });
window.addEventListener('appinstalled', () => { $('#instalar').hidden = true; });
$('#instalar').addEventListener('click', () => { convite?.prompt(); $('#instalar').hidden = true; });
navigator.serviceWorker?.register('sw.js').catch(() => {});
conferir();
