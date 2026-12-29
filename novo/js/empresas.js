// VERSÃO: v1.4.0 (28/12/2026)
// Regras de Empresas. Módulo puro, com testes.
import { somaDias } from './sessoes.js';

export const FILTROS = { todas: 'Todas', vencidas: 'Vencidas', vencendo: 'A vencer', sem_uso: 'Sem uso', teste: 'Teste' };

// Matriz de massa: a empresa de teste de onde saem as cópias de cada ramo.
export const RAMOS = { imoveis: 'Imóveis', familia: 'Família', agro: 'Agro', pecuaria: 'Pecuária', investimentos: 'Investimentos', obras: 'Obras' };

export const RAMOS_PLANO = { ...RAMOS, comercial: 'Comercial' };
export const PLANOS = { essencial: 'Essencial', plus: 'Plus', patrimonio: 'Patrimônio', Premium: 'Premium' };

// Massas oferecidas em "Começar com". Uma matriz pode servir a mais de um ramo.
export const massas = (empresas) => empresas.filter((e) => e.massa)
  .flatMap((e) => [e.massa, ...(e.massa_tambem || [])].map((ramo) => ({ valor: `${e.id}|${ramo}`, nome: `Massa de ${RAMOS[ramo]} (${e.nome})` })));

// Formulário de empresa nova → parâmetros do banco. Lança o erro que a tela mostra.
export function novaEmpresa(f, existentes, hoje) {
  const nome = f.nome.trim();
  if (!nome) throw new Error('Informe o nome da empresa.');
  if (existentes.some((e) => e.nome.trim().toLowerCase() === nome.toLowerCase())) throw new Error('Já existe uma empresa com esse nome.');
  if (!f.responsavel.trim()) throw new Error('Informe o responsável.');
  const expira = f.dias ? somaDias(hoje, Number(f.dias)) : null;
  if (f.matriz) {
    const [matriz, ramo] = f.matriz.split('|');
    return { p_matriz: matriz, p_nome: nome, p_responsavel: f.responsavel.trim(), p_expira: expira, p_ramo: ramo };
  }
  if (!f.ramos.length) throw new Error('Escolha pelo menos um ramo.');
  const fone = f.whatsapp.trim();
  if (fone && fone.replace(/\D/g, '').length < 10) throw new Error('WhatsApp incompleto. Use DDD e número.');
  return {
    p_nome: nome, p_responsavel: f.responsavel.trim(), p_plano: f.plano, p_expira: expira,
    p_ramos: f.ramos, p_whatsapp: fone || null, p_email: f.email.trim() || null, p_teste: f.teste,
  };
}

export function situacao(e, hoje) {
  if (!e.licenca) return { nome: 'Sem licença', tom: 'neutro' };
  if (e.licenca.status !== 'ativo') return { nome: { suspenso: 'Suspensa', cancelado: 'Cancelada', expirado: 'Expirada' }[e.licenca.status] || e.licenca.status, tom: 'neutro' };
  const v = e.licenca.expira;
  if (!v) return { nome: 'Ativa', tom: 'ok' };
  if (v < hoje) return { nome: 'Vencida', tom: 'agora' };
  return v <= somaDias(hoje, 15) ? { nome: 'A vencer', tom: 'atencao' } : { nome: 'Ativa', tom: 'ok' };
}

export function passa(e, filtro, hoje) {
  const s = situacao(e, hoje).nome;
  if (filtro === 'vencidas') return s === 'Vencida';
  if (filtro === 'vencendo') return s === 'A vencer';
  if (filtro === 'sem_uso') return !e.teste && (!e.ultimo_uso || e.ultimo_uso < somaDias(hoje, -30));
  if (filtro === 'teste') return e.teste;
  return true;
}

// O que cada empresa vai virar. Prorrogar conta de hoje quando já venceu.
export function planejar(acao, empresas, hoje, dias = 30) {
  return empresas.map((e) => {
    const l = e.licenca;
    const pula = (porque) => ({ e, pula: porque });
    if (acao === 'teste' || acao === 'cliente') {
      const alvo = acao === 'teste';
      if (!alvo && e.massa) return pula('é matriz de massa');
      return e.teste === alvo ? pula(alvo ? 'já é teste' : 'já é cliente') : { e, teste: alvo };
    }
    if (!l) return pula('sem licença');
    if (acao === 'prorrogar') {
      if (!l.expira) return pula('não tem validade');
      return { e, expira: somaDias(l.expira > hoje ? l.expira : hoje, dias), status: l.status };
    }
    if (acao === 'suspender') {
      if (e.matriz) return pula('é a sua matriz');
      return l.status === 'suspenso' ? pula('já está suspensa') : { e, expira: l.expira, status: 'suspenso' };
    }
    return l.status === 'ativo' ? pula('já está ativa') : { e, expira: l.expira, status: 'ativo' };
  });
}
