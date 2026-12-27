// Rodar: node --test novo/testes/   Só dados inventados: este repositório é público.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarSessoes, naSemana, porFuncao, resumo, segundaDe, semanas } from '../js/sessoes.js';
import { contaPessoa, meusCadastros, motivoFora } from '../js/pessoas.js';
import { montarAtencao } from '../js/atencao.js';

const ana = { id: '1', nome: 'Ana Exemplo', chave: 'ana exemplo', empresa: 'Empresa A' };
const ev = (hora, origem, item, detalhe = null) => ({ quando: `2026-03-10T${hora}:00-03:00`, origem, item, detalhe });
const um = (...l) => { const s = montarSessoes(l, ana); assert.equal(s.length, 1); return s[0]; };

test('silêncio de mais de 30 minutos separa sessões', () => {
  assert.equal(montarSessoes([ev('10:00', 'app', 'Recibo'), ev('10:30', 'app', 'Recibo'), ev('11:01', 'app', 'Recibo')], ana).length, 2);
});
test('aviso do robô e comunicação sozinha não são uso', () => {
  assert.equal(montarSessoes([ev('10:00', 'bot_envio', 'Aviso'), ev('10:01', 'comunicacao', 'x', 'exibiu')], ana).length, 0);
});
test('resultados', () => {
  assert.equal(um(ev('10:00', 'app_login', 'login')).resultado, 'entrou');
  assert.equal(um(ev('10:00', 'bot', 'mensagem', 'menu')).resultado, 'conversou');
  assert.equal(um(ev('10:00', 'bot', 'Recibo', 'menu · aguardando_resposta')).resultado, 'parou');
  assert.equal(um(ev('10:00', 'bot', 'mensagem', 'voz · nao_identificado')).resultado, 'nao_entendeu');
  assert.equal(um(ev('10:00', 'bot', 'Recibo', 'erro')).resultado, 'erro');
  assert.equal(um(ev('10:00', 'bot', 'Recibo', 'menu · aguardando_resposta'), ev('10:01', 'bot', 'Recibo', 'menu')).resultado, 'concluiu');
  assert.equal(um(ev('10:00', 'app', 'Recibo'), ev('10:01', 'bot', 'Pendências', 'menu · aguardando_resposta')).resultado, 'parte');
});
test('concluir e repetir a mesma função não desfaz a conclusão', () => {
  assert.equal(um(ev('10:00', 'bot', 'Recibo', 'menu'), ev('10:01', 'bot', 'Recibo', 'menu · aguardando_resposta')).resultado, 'concluiu');
});
test('leitura por IA sozinha não conclui; com o envio, conclui', () => {
  const ia = [ev('10:00', 'app', 'Ler documento'), ev('10:00', 'app_ia', 'Ler documento')];
  assert.equal(um(...ia).resultado, 'parou');
  assert.equal(um(...ia, ev('10:02', 'app', 'Enviar documento')).resultado, 'concluiu');
});
test('registro automático não vira conclusão', () => {
  assert.equal(um(ev('10:00', 'app_login', 'login'), ev('10:01', 'app', 'comercial.aviso_cadastro')).resultado, 'entrou');
});
test('dia é o de São Paulo, mesmo perto da meia-noite', () => {
  const [s] = montarSessoes([{ quando: '2026-03-11T02:30:00Z', origem: 'app', item: 'Recibo' }], ana);
  assert.equal(s.dia, '2026-03-10');
});
test('semanas começam na segunda e não se sobrepõem', () => {
  assert.equal(segundaDe('2026-03-15'), '2026-03-09');
  assert.equal(segundaDe('2026-03-09'), '2026-03-09');
  assert.deepEqual(semanas('2026-03-11', 2), [{ inicio: '2026-03-02', fim: '2026-03-08' }, { inicio: '2026-03-09', fim: '2026-03-11' }]);
});
test('mesma pessoa em duas empresas conta uma vez', () => {
  const a = montarSessoes([ev('10:00', 'app', 'Recibo')], ana);
  const b = montarSessoes([ev('10:00', 'app', 'Recibo')], { ...ana, id: '2', empresa: 'Empresa B' });
  assert.deepEqual(resumo([...a, ...b]), { sessoes: 2, concluidas: 2, emParte: 0, pessoas: 1 });
  assert.equal(porFuncao([...a, ...b])[0].pessoas, 1);
  assert.equal(naSemana(a, semanas('2026-03-11', 1)[0]).length, 1);
});
test('quem fica fora da conta, e o ajuste manual vence', () => {
  const meus = meusCadastros([{ id: '9', nome: 'Zeca Dono' }]);
  const p = (id, nome, empresa) => ({ id, nome, empresa });
  assert.equal(motivoFora(p('9', 'Outro', 'A'), meus), 'Seu login');
  assert.equal(motivoFora(p('5', 'Zéca D.', 'A'), meus), 'Mesmo nome que o seu');
  assert.equal(motivoFora(p('6', 'Bia', 'Sítio Testes'), meus), 'Teste');
  assert.equal(motivoFora(p('7', 'Bia', 'Contestes SA'), meus), null);
  assert.equal(contaPessoa(p('5', 'Zeca D.', 'A'), meus, { 5: true }), true);
  assert.equal(contaPessoa(p('7', 'Bia', 'A'), meus, { 7: false }), false);
});
test('atenção agrupa, ordena e avisa IA sem limite', () => {
  const l = montarAtencao({
    sinais: [{ tipo: 'baixo_acesso', titulo: 'A', subtitulo: 'x' }, { tipo: 'licenca_vencida', titulo: 'B', subtitulo: 'y' }, { tipo: 'licenca_vencida', titulo: 'C', subtitulo: 'z' }],
    ia: [{ provedor: 'anthropic', estado: 'ok', limite_mensal_usd: null, gasto_mes_usd: '1.5' }, { provedor: 'gemini', estado: 'ok', limite_mensal_usd: '10', gasto_mes_usd: '8.5' }],
    cotas: [{ situacao: 'limite_atingido', nome_empresa: 'D', cota_rotulo: 'Ativos', usado: 5, limite: 5 }],
  });
  assert.deepEqual(l.map((x) => x.id), ['licenca_vencida', 'cota_limite_atingido', 'ia_gasto', 'ia_sem_limite', 'baixo_acesso']);
  assert.equal(l[0].linhas.length, 2);
});
test('sinal desconhecido aparece em vez de sumir', () => {
  assert.equal(montarAtencao({ sinais: [{ tipo: 'novo', tone: 'red', titulo: 'A', subtitulo: 'x' }] })[0].nivel, 'agora');
});
