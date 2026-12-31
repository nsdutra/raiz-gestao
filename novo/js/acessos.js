// VERSÃO: v1.1.0 (31/12/2026)
// Regras de Pessoas e acessos. Módulo puro, com testes.
import { chaveDe } from './pessoas.js';

export const FILTROS = { todas: 'Todas', conferir: 'Conferir', com: 'Com login', sem: 'Sem login' };
export const PERFIS = { admin: 'Administrador', operador: 'Operador', consulta: 'Consulta' };
const DA_RAIZ = new Set(['master', 'master_plataforma']);
export const nomePerfil = (p) => PERFIS[p] || (DA_RAIZ.has(p) ? 'Equipe Raiz' : p || 'sem perfil');

const igual = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();

// O que precisa de olho humano. Lista vazia = nada a conferir.
// Quem já usou o login em outra empresa não é um acesso parado.
export const usouEmOutra = (p, lista) => !p.login_ultimo && lista.some((x) => x.login_id === p.login_id && x.login_ultimo);
export function pendencias(p, lista = []) {
  if (!p.pessoa_id) return ['Login sem cadastro em nenhuma empresa'];
  if (!p.login_id) return [];
  return [
    p.email && !igual(p.email, p.login_email) && 'O e-mail do cadastro é diferente do login',
    !p.login_ultimo && !usouEmOutra(p, lista) && 'Nunca entrou',
  ].filter(Boolean);
}

export function passa(p, filtro, lista = []) {
  if (filtro === 'conferir') return pendencias(p, lista).length > 0;
  if (!p.pessoa_id) return false;
  if (filtro === 'com') return Boolean(p.login_id);
  if (filtro === 'sem') return !p.login_id;
  return true;
}

export function achou(p, busca) {
  const t = chaveDe(busca);
  return !t || [p.nome, p.nome_empresa, p.email, p.login_email].some((x) => chaveDe(x).includes(t));
}

// Os outros cadastros da mesma pessoa: quem usa o mesmo login.
export const mesmosLogins = (lista, p) => (p.login_id ? lista.filter((x) => x.pessoa_id && x.login_id === p.login_id) : [p]);

// O que dá para fazer com este cadastro. O banco confere de novo.
export function acoes(p, meuLogin) {
  if (!p.pessoa_id) return [];
  if (!p.login_id) return ['ligar'];
  if (p.login_id === meuLogin || DA_RAIZ.has(p.perfil)) return [];
  return ['link', 'trocar', 'tirar'];
}

// Tirar o acesso do último administrador deixa a empresa sem ninguém para cuidar das pessoas.
export const ultimoAdmin = (lista, p) => p.perfil === 'admin' && Boolean(p.login_id)
  && !lista.some((x) => x.cliente_id === p.cliente_id && x.pessoa_id !== p.pessoa_id && x.perfil === 'admin' && x.login_id);
