// VERSÃO: v1.1.0 (27/12/2026)
export const $ = (s, e = document) => e.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FUSO = 'America/Sao_Paulo';
export const ddmm = (dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
export const hora = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(new Date(d));
export const diaCurto = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(d)).replace('.', '');
export const dolar = (v) => `US$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

let relogio;
export function avisar(texto) {
  const t = $('#aviso');
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(relogio);
  relogio = setTimeout(() => { t.hidden = true; }, 4000);
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); avisar('Copiado. Cole na conversa com o Claude.'); } catch { avisar('O navegador não deixou copiar.'); }
}

export const falha = (oque, e) => `<div class="falha" role="alert"><b>Não consegui ler ${esc(oque)}.</b><p>${esc(e?.message || '')}</p><button data-a="atualizar">Tentar de novo</button></div>`;
export const espera = (texto) => `<p class="espera" role="status">${esc(texto)}</p>`;
export const barra = (a, b) => `<svg class="barra" aria-hidden="true"><rect class="fundo" width="100%" height="100%" rx="4"/><rect class="cheio" width="${b ? Math.round((a / b) * 100) : 0}%" height="100%" rx="4"/></svg>`;
