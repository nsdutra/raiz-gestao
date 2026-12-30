// VERSÃO: v1.1.0 (29/12/2026)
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

// Avisos do robô para uma pessoa. Os dias são os que o robô segue.
export const RESUMO = 'alertar.consolidado_carteira';
export const RITMOS = { diario: 'Todo dia', semanal: 'Toda segunda', quinzenal: 'Segunda sim, segunda não', mensal: 'Todo dia 5', trimestral: 'Dia 5 de fev, mai, ago e nov' };
export const nomeAviso = (t) => { const x = t.replace(/^Alertas? (de |do |da )?/i, ''); return x.charAt(0).toUpperCase() + x.slice(1); };
export function impedimento(d) {
  if (!d.empresa) return 'O robô está desligado para a empresa toda. Ligue na ficha da empresa.';
  if (!d.whatsapp) return 'Sem WhatsApp no cadastro: nada chega a esta pessoa.';
  return '';
}
export function avisosPorTema(avisos) {
  const m = new Map();
  for (const a of avisos) if (a.codigo !== RESUMO && a.empresa) m.set(a.tema, [...(m.get(a.tema) || []), a]);
  return [...m];
}
