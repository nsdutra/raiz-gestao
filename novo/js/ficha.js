// VERSÃO: v1.0.0 (29/12/2026)
// Regras da ficha da empresa e dos convites. Módulo puro, com testes.
const SEM_LIMITE = 9999;
export function limites(cotas) {
  return cotas.filter((c) => c.motivo !== 'sem_ramo' && c.limite !== null && Number(c.limite) < SEM_LIMITE)
    .map((c) => ({ nome: c.rotulo, usado: Number(c.usado), limite: Number(c.limite), mensal: c.cota_tipo === 'mensal' }))
    .map((c) => ({ ...c, tom: c.usado >= c.limite ? 'agora' : c.usado >= c.limite * 0.9 ? 'atencao' : '' }))
    .sort((a, b) => b.usado / (b.limite || 1) - a.usado / (a.limite || 1) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
// Só o que o plano da empresa libera e ela pode ligar ou desligar.
export const temas = (l) => l.filter((t) => t.liberado && t.controle_empresa);

export const TIPOS_CONVITE = { amigo: 'Amigo (antes do cadastro)', levantamento: 'Levantamento (antes da reunião)' };
const NOMES = { amigo: 'Amigo', levantamento: 'Levantamento', robo: 'Robô', familia: 'Família' };
export const nomeTipo = (t) => NOMES[t] || t;
// Mesmos endereços de public.fn_lead_convite_gerar.
export function linkConvite(tipo, token) {
  const c = encodeURIComponent(token);
  if (tipo === 'robo') return `https://wa.me/5511978950609?text=${encodeURIComponent(`Oi! Meu código é R-${token}`)}`;
  if (tipo === 'levantamento' || tipo === 'familia') return `https://raizpatrimonio.com.br/${tipo}/?c=${c}`;
  return `https://raizpatrimonio.com.br/amigos?c=${c}`;
}
