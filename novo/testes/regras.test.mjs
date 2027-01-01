// Rodar: node --test novo/testes/   Só dados inventados: este repositório é público.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montarSessoes, naSemana, porFuncao, resumo, segundaDe, semanas } from '../js/sessoes.js';
import { contaPessoa, meusCadastros, motivoFora } from '../js/pessoas.js';
import * as A from '../js/acessos.js';
import * as P from '../js/planos.js';
import * as D from '../js/demandas.js';
import { montarAtencao } from '../js/atencao.js';
import { alvosDaLeitura, maisAbertas, noFiltro, nomeDaTela, porEmpresa } from '../js/navegacao.js';
import * as J from '../js/jornada.js';
import * as Q from '../js/conversa.js';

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

const { conversa, lerRobo, ondeParou } = await import('../js/conversa.js');
const rb = (hora, item, detalhe, x = {}) => ({ ...ev(hora, 'bot', item, detalhe), ...x });
const W = 'menu · aguardando_resposta';
test('mensagem do robô vira pergunta e opções curtas', () => {
  assert.deepEqual(lerRobo('📅 *Agenda* — o que você quer ver?\n\n1️⃣ Hoje — O que vence\n2️⃣ Este mês\n\nResponda com o número da opção.'),
    { fala: ['Agenda — o que você quer ver?'], opcoes: ['Hoje', 'Este mês'] });
  assert.deepEqual(lerRobo('E agora?\nalertas️⃣ Ver todos\nmenu️⃣ Mais').opcoes, ['Ver todos', 'Mais']);
});
test('registro interno some e repetição seguida é somada', () => {
  const l = conversa([rb('10:00', 'mensagem', 'menu', { etapa: 'empresa_fixada' }), ev('10:01', 'app_login', 'login'), ev('10:01', 'app_login', 'login'), ev('10:09', 'app_login', 'login')]);
  assert.equal(l.length, 1);
  assert.equal(l[0].vezes, 2);
});
test('diz em que pergunta a pessoa parou, só se foi o fim', () => {
  const p = rb('10:00', 'Acesso', W, { robo: '🎙️ Entendi: *Recuperar acesso*. Confirma?\n1️⃣ Sim' });
  assert.equal(ondeParou([p]), 'Entendi: Recuperar acesso. Confirma?');
  assert.equal(ondeParou([p, rb('10:01', 'Acesso', 'menu', { dados: { ferramenta: 'x' } })]), null);
});
test('saúde não mostra conteúdo', () => {
  const [x] = conversa([rb('10:00', 'Saúde', W, { dados: { oculto: true } })]);
  assert.equal(x.texto, 'Saúde: conteúdo de saúde, não exibido');
});
test('app mostra em quê a pessoa mexeu', () => {
  const [x] = conversa([{ ...ev('10:00', 'app', 'Dar baixa'), dados: { competencia: '11/2026', valor: 1500 } }]);
  assert.equal(x.texto, 'Dar baixa: 11/2026, R$ 1.500,00');
});
test('quem só leu a agenda recebeu o que pediu', () => {
  const s = um(rb('10:00', 'Pendências', W, { etapa: 'agenda_navegar', robo: '📅 *Hoje, qua 11/03*' }));
  assert.equal(s.resultado, 'concluiu');
  assert.equal(ondeParou(s.eventos), null);
  assert.equal(conversa(s.eventos)[0].texto, 'Mostrou a agenda: Hoje, qua 11/03');
});

const { montarOportunidades } = await import('../js/oportunidades.js');
const E = await import('../js/empresas.js');
test('parou em uma função e acertou o mesmo valor por outra', () => {
  const p = rb('10:00', 'Conciliação', W, { robo: 'Entendi assim:\n💰 R$ 3.000,00\n1️⃣ Confirma' });
  const pago = (soma) => rb('10:01', 'Diárias', null, { etapa: 'rotina_casa_pagamento', dados: { n: 12, soma } });
  const s = um(p, pago(3000));
  assert.equal(s.resultado, 'outro');
  assert.equal(resumo([s]).concluidas, 1);
  assert.equal(um(p, pago(200)).resultado, 'parte');
  assert.equal(conversa(s.eventos)[1].texto, 'Deu baixa em 12 diárias, R$ 3.000,00');
  assert.deepEqual(montarOportunidades([s]).map((x) => x.id), ['outro_caminho|Conciliação']);
});
test('mostra a opção que a pessoa tocou', () => {
  const l = conversa([rb('10:00', 'mensagem', W, { robo: 'O que é?\n1️⃣ É comprovante ← é isso que eu li\n2️⃣ Outro' }), rb('10:01', 'Conciliação', W, { robo: 'Confirma?', dados: { resposta: '1' } })]);
  assert.equal(l[1].pessoa, 'Escolheu “É comprovante”');
});
test('mais de quatro passos vira oportunidade; quatro não', () => {
  const n = (q) => um(...Array.from({ length: q - 1 }, (_, i) => rb(`10:0${i}`, 'Recibo', W, { robo: `Pergunta ${i}` })), rb('10:09', 'Recibo', 'menu'));
  assert.equal(montarOportunidades([n(4)]).length, 0);
  assert.equal(montarOportunidades([n(5)])[0].tipo, 'muitos_passos');
});
test('empresas: situação, filtro e plano de cada ação', () => {
  const H = '2026-03-10';
  const e = (expira, status = 'ativo', x = {}) => ({ nome: 'A', teste: false, licenca: { id: 'l', expira, status }, ...x });
  assert.equal(E.situacao(e('2026-03-09'), H).nome, 'Vencida');
  assert.equal(E.situacao(e('2026-03-10'), H).nome, 'A vencer');
  assert.equal(E.situacao(e(null), H).nome, 'Ativa');
  assert.equal(E.passa(e(null, 'ativo', { teste: true }), 'sem_uso', H), false);
  assert.equal(E.planejar('prorrogar', [e('2026-01-01')], H, 30)[0].expira, '2026-04-09');
  assert.equal(E.planejar('prorrogar', [e('2026-03-20')], H, 30)[0].expira, '2026-04-19');
  assert.equal(E.planejar('prorrogar', [e(null)], H)[0].pula, 'não tem validade');
  assert.equal(E.planejar('suspender', [e(null, 'ativo', { matriz: true })], H)[0].pula, 'é a sua matriz');
});

test('matriz de massa não vira cliente', () => {
  assert.equal(E.planejar('cliente', [{ id: 'a', teste: true, massa: 'agro' }], '2026-12-27')[0].pula, 'é matriz de massa');
});

test('empresa nova: valida e monta os parâmetros', () => {
  const f = { nome: ' Casa Lima ', responsavel: 'Dona Lima', whatsapp: '', email: '', plano: 'patrimonio', dias: '30', ramos: ['investimentos'], teste: false };
  const p = E.novaEmpresa(f, [], '2026-12-28');
  assert.equal(p.p_nome, 'Casa Lima');
  assert.equal(p.p_expira, '2027-01-27');
  assert.equal(p.p_whatsapp, null);
  assert.equal(E.novaEmpresa({ ...f, dias: '' }, [], '2026-12-28').p_expira, null);
  assert.throws(() => E.novaEmpresa({ ...f, ramos: [] }, [], '2026-12-28'), /ramo/);
  assert.throws(() => E.novaEmpresa({ ...f, whatsapp: '9999' }, [], '2026-12-28'), /WhatsApp/);
  assert.throws(() => E.novaEmpresa(f, [{ nome: 'casa lima' }], '2026-12-28'), /Já existe/);
});

test('empresa copiada da matriz não pede ramo nem plano', () => {
  const p = E.novaEmpresa({ matriz: 'm1|familia', nome: 'Demo', responsavel: 'Ana', dias: '', ramos: [], whatsapp: '', email: '' }, [], '2026-12-28');
  assert.deepEqual(p, { p_matriz: 'm1', p_nome: 'Demo', p_responsavel: 'Ana', p_expira: null, p_ramo: 'familia' });
});

test('uma matriz pode oferecer duas massas', () => {
  const l = E.massas([{ id: 'a', nome: 'Demo', massa: 'agro', massa_tambem: ['familia'] }, { id: 'b', nome: 'Outra', massa: 'obras' }, { id: 'c', nome: 'X', massa: null }]);
  assert.deepEqual(l.map((x) => x.valor), ['a|agro', 'a|familia', 'b|obras']);
  assert.equal(l[1].nome, 'Massa de Família (Demo)');
});

test('navegação: código vira nome, tela nova não some e nomes iguais somam', () => {
  assert.equal(nomeDaTela('ativos.ficha-ativo'), 'Ficha do ativo');
  assert.equal(nomeDaTela('i.rv.renda_mensal'), 'Rv renda mensal');
  assert.equal(nomeDaTela('constructor'), 'Constructor');
  assert.deepEqual(maisAbertas([{ acao: 'hoje', qtd: '2' }, { acao: 'ativos', qtd: 2 }, { acao: 'ativos.home', qtd: 3 }]),
    [{ nome: 'Patrimônio', vezes: 5 }, { nome: 'Hoje', vezes: 2 }]);
});

test('filtro de uso: pessoa com dois cadastros soma os dois, e a empresa restringe', () => {
  const l = [{ id: '1', chave: 'ana', empresa: 'A', cliente: 'a' }, { id: '2', chave: 'ana', empresa: 'B', cliente: 'b' }, { id: '3', chave: 'bia', empresa: 'A', cliente: 'a' }];
  assert.equal(noFiltro(l, { pessoa: 'ana', empresa: '' }).length, 2);
  assert.deepEqual(alvosDaLeitura(l, { pessoa: '', empresa: '' }), [{ cliente: null, pessoa: null }]);
  assert.deepEqual(alvosDaLeitura(l, { pessoa: 'ana', empresa: '' }), [{ cliente: 'a', pessoa: '1' }, { cliente: 'b', pessoa: '2' }]);
  assert.deepEqual(alvosDaLeitura(l, { pessoa: '', empresa: 'A' }), [{ cliente: 'a', pessoa: null }]);
  assert.deepEqual(alvosDaLeitura(l, { pessoa: 'ana', empresa: 'B' }), [{ cliente: 'b', pessoa: '2' }]);
});

test('registros da mesma pessoa ficam separados por empresa', () => {
  const l = [{ e: 'B', n: 1 }, { e: 'A', n: 2 }, { e: 'B', n: 3 }];
  assert.deepEqual(porEmpresa(l, (x) => x.e).map(([e, x]) => [e, x.map((y) => y.n)]), [['A', [2]], ['B', [1, 3]]]);
});

test('acessos: o que conferir, filtro, busca e ações', () => {
  const b = { pessoa_id: '1', cliente_id: 'a', nome: 'Ána Lima', nome_empresa: 'A', perfil: 'admin', email: 'Ana@x.com', login_id: 'l1', login_email: 'ana@x.com', login_ultimo: '2026-01-01' };
  assert.deepEqual(A.pendencias(b), []);
  assert.equal(A.pendencias({ ...b, login_email: 'outra@x.com', login_ultimo: null }).length, 2);
  assert.equal(A.pendencias({ ...b, login_id: null }).length, 0);
  const solto = { pessoa_id: null, login_id: 'l9', login_email: 'z@x.com' };
  assert.ok(A.passa(solto, 'conferir') && !A.passa(solto, 'todas') && !A.passa(solto, 'com'));
  assert.ok(A.achou(b, 'ana li') && !A.achou(b, 'bia'));
  assert.deepEqual(A.acoes(b, 'eu'), ['link', 'trocar', 'tirar']);
  assert.deepEqual(A.acoes(b, 'l1'), []);
  assert.deepEqual(A.acoes({ ...b, perfil: 'master' }, 'eu'), []);
  assert.deepEqual(A.acoes({ ...b, login_id: null }, 'eu'), ['ligar']);
  assert.ok(A.ultimoAdmin([b], b) && !A.ultimoAdmin([b, { ...b, pessoa_id: '2', login_id: 'l2' }], b));
});

const catalogo = () => P.montar({
  planos: [{ codigo: 'plus', nome: 'Plus', empresas: 4 }, { codigo: 'novo', nome: 'Plano novo', empresas: 0 }],
  perfis: [{ codigo: 'admin', escopo: 'empresa', pessoas: 2 }, { codigo: 'master', escopo: 'plataforma', pessoas: 1 }], categorias: [],
  funcoes: [{ codigo: 'cofre.ativos.criar', nome: 'Novo ativo', area: 'cofre', planos: { plus: { lim: 50, av: 40, cat: 'k', ups: null } }, perfis: ['admin'] },
    { codigo: 'x.y', nome: 'Nova', area: null, planos: { novo: { lim: null, av: null, cat: null, ups: null } }, perfis: [] },
    { codigo: 'ativos.membros.criar', nome: 'Animal', area: 'cofre', planos: { plus: { lim: 9999, av: null, cat: null, ups: null } }, perfis: ['admin'] }],
});

test('planos: colunas, temas e o que conferir', () => {
  const c = catalogo();
  assert.deepEqual(c.ordem, ['plus', 'admin', 'novo', 'master']);
  assert.equal(c.colunas.master.pode, false);
  const [ativo, nova, animal] = c.funcoes;
  assert.deepEqual([ativo.tema, nova.tema, animal.semValor, ativo.semValor], ['Limites de uso', 'Equipe Raiz e sistema', 9999, null]);
  assert.ok(!P.conferir(nova) && !P.conferir(ativo) && P.conferir({ ...ativo, perfis: new Set() }) && P.conferir({ ...ativo, planos: {} }));
  const est = (col, f) => P.original(col, f);
  assert.ok(P.difere(ativo, [c.colunas.plus, c.colunas.novo], est) && !P.difere(ativo, [c.colunas.plus, c.colunas.admin], est));
});

test('planos: digitar o limite', () => {
  const x = { on: true, lim: 50, av: 40, cat: 'k', ups: null };
  assert.deepEqual(P.novoLimite(x, '100', null), { ...x, lim: 100, av: 80 });
  assert.deepEqual(P.novoLimite(x, '', 9999), { ...x, lim: 9999, av: null });
  assert.equal(P.novoLimite(x, '0', null).on, false);
  assert.equal(P.novoLimite({ ...x, lim: 9999, av: null }, '10', 9999).av, null);
  assert.ok(P.invalido({ ...x, av: 60 }) && !P.invalido(x) && P.mesmo({ ...x }, x) && !P.mesmo({ ...x, ups: 'novo' }, x));
  assert.deepEqual(P.alternar(P.alternar(x, x), x), x);
});

test('planos: o que vai para o banco', () => {
  const c = catalogo();
  const [f] = c.funcoes;
  const [fn, p] = P.chamada(c.colunas.plus, f, { on: true, lim: 60, av: 50, cat: 'k', ups: null });
  assert.equal(fn, 'fn_plano_funcionalidade_definir');
  assert.deepEqual([p.p_limite, p.p_limite_aviso, p.p_plano_sugerido], [60, 50, '']);
  assert.equal(P.chamada(c.colunas.admin, f, { on: false })[0], 'fn_definir_perfil_funcionalidade');
  assert.equal(P.texto({ on: true, lim: 9999, av: null }, f), 'Sem limite');
  assert.match(P.alerta(c.colunas.plus, f), /preço/);
});

const emps = new Map([['r', { id: 'r', nome: 'Raiz X', matriz: true }], ['a', { id: 'a', nome: 'Empresa A' }], ['t', { id: 't', nome: 'Empresa T', teste: true }]]);
const dem = (x) => ({ id: '1', cliente_id: 'a', cliente_nome: 'Empresa A', origem: 'manual', ...x });

test('demandas: o que vem de cliente se separa do que é sobre ele e do interno', () => {
  const g = (x, m = {}) => D.classificar(dem(x), { empresas: emps, ...m });
  const autores = (nome, equipe) => ({ autores: new Map([['1', { nome, equipe }]]) });
  assert.equal(g({}, autores('Ana', false)).como, 'Pedido de Ana pelo app');
  assert.equal(g({ origem: 'bot' }).grupo, 'cliente');
  assert.equal(g({}, autores('Caio', true)).grupo, 'sobre');
  assert.equal(g({ origem: 'claude' }).grupo, 'sobre');
  assert.equal(g({ origem: 'documento' }).grupo, 'sobre');
  assert.equal(g({ cliente_id: 'r', cliente_nome: 'Raiz X' }).grupo, 'raiz');
  assert.deepEqual([g({ cliente_id: 'r', cliente_nome: 'Raiz X', origem: 'automacao' }, { documentos: new Map([['1', 'Empresa A']]) })].map((x) => [x.grupo, x.empresa]), [['cliente', 'Empresa A']]);
  assert.equal(g({ cliente_id: 'r', cliente_nome: 'Raiz X', origem: 'automacao' }, { documentos: new Map([['1', 'Raiz X']]) }).grupo, 'raiz');
  assert.equal(g({ cliente_id: 't', cliente_nome: 'Empresa T' }).grupo, 'raiz');
});

test('demandas: autor, ordem, filtro e prazo', () => {
  const pessoas = [{ nome: 'Caio', nome_empresa: 'Empresa A', perfil: 'master' }, { nome: 'Ana', nome_empresa: 'Empresa A', perfil: 'admin' }];
  const h = (p) => [{ acao: 'nota', pessoa: 'Outro' }, { acao: 'criar', pessoa: p }];
  assert.deepEqual([D.autorDe(h('Caio'), 'Empresa A', pessoas).equipe, D.autorDe(h('Ana'), 'Empresa A', pessoas).equipe, D.autorDe(h('Ana'), 'Empresa A', pessoas, ['ANA']).equipe], [true, false, true]);
  assert.equal(D.autorDe([], 'Empresa A', pessoas), null);
  const l = [{ id: 'x', titulo: 'Um', atualizado_em: '2026-03-02', de: { grupo: 'raiz', empresa: '' }, subtipo: 'produto', situacao: 'sem_prazo' }, { id: 'y', titulo: 'Dois', atualizado_em: '2026-03-01', de: { grupo: 'cliente', empresa: 'Empresa A' }, subtipo: 'suporte', situacao: 'atrasada' }];
  assert.deepEqual(D.ordenar(l).map((d) => d.id), ['y', 'x']);
  const f = { origem: 'todas', tipo: '', situacao: 'abertas', busca: '' };
  assert.equal(l.filter((d) => D.passa(d, { ...f, busca: 'empresa a' })).length, 1);
  assert.equal(l.filter((d) => D.passa(d, { ...f, situacao: 'atrasada', origem: 'cliente' })).length, 1);
  const agora = new Date('2026-03-10T12:00:00Z');
  assert.equal(D.prazo({ sla_resolucao_ate: '2026-03-05T12:00:00Z' }, agora).texto, 'Prazo venceu há 5 dias');
  assert.equal(D.prazo({ sla_resolucao_ate: '2026-03-10T13:00:00Z' }, agora).texto, 'Vence em 1 hora');
  assert.deepEqual(D.paragrafos('[10/03/2026] A. [11/03/2026] B'), ['[10/03/2026] A.', '[11/03/2026] B']);
});

const RG = await import('../js/regras.js');
test('regras: rascunho guarda só o que mudou e some quando volta', () => {
  const m = new Map();
  const a = { codigo: 'x', nome: 'Aviso', ligado: true, gravidade: 'atencao', dias: 7 };
  RG.mudar(m, 'alerta', a, 'ligado', false);
  RG.mudar(m, 'alerta', a, 'dias', 10);
  assert.deepEqual(m.get('alerta|x'), { ligado: false, dias: 10 });
  assert.deepEqual(RG.diferencas(a, m.get('alerta|x')), ['Ligado → Desligado', '7 dias antes → 10 dias antes']);
  RG.mudar(m, 'alerta', a, 'ligado', true);
  RG.mudar(m, 'alerta', a, 'dias', 7);
  assert.equal(m.size, 0);
});
test('regras: grupos, busca sem acento e dias', () => {
  const r = (codigo, nome, acao, modos) => ({ codigo, nome, acao, modos });
  const g = RG.porGrupo([r('A', 'Certeza', 'dar_baixa', ['sugerir']), r('B', 'Dicionário · Escola', 'sugerir_categoria', ['sugerir']), r('C', 'Saldo', 'ignorar', []), r('D', 'Seguro', 'sugerir_categoria', ['sugerir'])]);
  assert.deepEqual(g.map(([n, l]) => n + l.length), ['Baixas e vínculos1', 'Sugestão de categoria1', 'Dicionário do cartão1', 'Fixas no sistema1']);
  assert.ok(RG.contem({ nome: 'Condomínio', codigo: 'R08' }, 'condominio'));
  assert.equal(RG.diasValidos('0'), 0);
  assert.equal(RG.diasValidos('-1'), null);
  assert.equal(RG.diasValidos(''), null);
});

const PL = await import('../js/plataforma.js');
test('plataforma: agenda do cron vira horário de Brasília', () => {
  assert.equal(PL.agenda('0 12 * * *'), 'todo dia, 9:00');
  assert.equal(PL.agenda('30 21 * * 1-5'), 'dias úteis, 18:30');
  assert.equal(PL.agenda('0 22 * * 0'), 'domingo, 19:00');
  assert.equal(PL.agenda('0 1 * * 0'), 'sábado, 22:00');
  assert.equal(PL.agenda('13 13 3 * *'), 'todo dia 3, 10:13');
  assert.equal(PL.agenda('*/5 * * * *'), '*/5 * * * *');
  assert.equal(PL.agenda('10-45/5 10 * * *'), 'todo dia, de 7:10 a 7:45');
  assert.equal(PL.agenda('13 13 3-10 * *'), 'do dia 3 ao 10, 10:13');
});
test('plataforma: limite digitado', () => {
  assert.equal(PL.lerLimite(''), null);
  assert.equal(PL.lerLimite('7,50'), 7.5);
  assert.equal(PL.lerLimite('0'), undefined);
  assert.equal(PL.lerLimite('abc'), undefined);
});
test('plataforma: prazo, aviso preso na data velha e o que falta cadastrar', () => {
  const v = (vence, aviso = vence, x = {}) => ({ id: 'i', titulo: 'GitHub, chave', vence, aviso, recorrente: false, ...x });
  assert.equal(PL.prazo(v('2026-12-30'), '2026-12-29').nome, '1 dia');
  assert.equal(PL.prazo(v('2026-12-28'), '2026-12-29').nome, 'Vencido');
  assert.equal(PL.prazo(v('2026-12-28', undefined, { recorrente: true }), '2026-12-29').nome, 'Em aberto');
  assert.equal(PL.avisoErrado(v('2027-10-25', '2027-01-28')), true);
  assert.equal(PL.avisoErrado(v('2027-10-25', null)), false);
  assert.ok(!PL.semCadastro([v('2027-01-01')]).some((f) => f.nome === 'GitHub'));
  assert.ok(PL.semCadastro([]).some((f) => f.nome.startsWith('Domínio')));
});
test('plataforma: só falha e vencimento perto sobem para Hoje', () => {
  const r = (codigo, resultado) => ({ codigo, resultado, erro: null });
  const d = { hoje: '2026-12-29', rotinas: [r('a', 'falhou'), r('b', 'parcial'), r('c', 'disparou')], vencimentos: [{ titulo: 'Chave', vence: '2027-01-20', recorrente: false }, { titulo: 'Longe', vence: '2027-10-01', recorrente: false }] };
  const s = PL.sinais(d);
  assert.deepEqual(s.map((x) => [x.id, x.nivel, x.linhas.length]), [['rotina', 'agora', 1], ['vencimento', 'semana', 1]]);
  assert.deepEqual(PL.ordenarRotinas(d.rotinas).map((x) => x.codigo), ['a', 'b', 'c']);
});

test('plataforma: fonte sobe para Hoje só na segunda falha seguida', () => {
  const f = (fonte, seguidas) => ({ fonte, seguidas, desde: '2026-12-30T09:00', erro: 'HTTP 503' });
  const s = PL.sinais({ hoje: '2027-01-01', rotinas: [], vencimentos: [], fontes: [f('FIPE', 1), f('Banco Central', 2), f('CVM', 0)] });
  assert.deepEqual(s.map((x) => [x.id, x.nivel, x.linhas]), [['fonte', 'agora', [['Banco Central', '2 rodadas seguidas, desde 30/12. HTTP 503']]]]);
  assert.deepEqual([0, 1, 2].map((n) => PL.situacaoFonte(f('x', n)).tom), ['ok', 'atencao', 'agora']);
  assert.deepEqual(PL.sinais({ hoje: '2027-01-01', rotinas: [], vencimentos: [] }), []);
});

const FI = await import('../js/ficha.js');
test('ficha: limites mostram só o que vale, do mais cheio ao mais vazio', () => {
  const c = (rotulo, usado, limite, motivo = null) => ({ rotulo, usado, limite, motivo, cota_tipo: 'estoque' });
  const l = FI.limites([c('A', 1, 10), c('B', 0, 9999), c('C', 0, 10, 'sem_ramo'), c('D', 10, 10), c('E', 9, 10), c('F', 0, null)]);
  assert.deepEqual(l.map((x) => x.nome + x.tom), ['Dagora', 'Eatencao', 'A']);
});
test('ficha: endereço do convite segue o tipo', () => {
  assert.equal(FI.linkConvite('amigo', 'abc'), 'https://raizpatrimonio.com.br/amigos?c=abc');
  assert.equal(FI.linkConvite('levantamento', 'abc'), 'https://raizpatrimonio.com.br/levantamento/?c=abc');
  assert.ok(FI.linkConvite('robo', 'abc').endsWith('R-abc'));
});

test('mensagens: quando aparece, sem repetir', () => {
  const m = (...q) => RG.quando({ quando: q.map(([tipo, valor]) => ({ tipo, valor })) });
  assert.equal(m(), 'no primeiro uso');
  assert.equal(m(['dependencia_mensagem', {}], ['dependencia_mensagem', {}]), 'depois das boas-vindas');
  assert.equal(m(['dias_para_expirar_licenca', -1], ['dias_para_expirar_licenca', -7]), '1 dia depois de vencer ou 7 dias depois de vencer');
  assert.equal(m(['tem_contrato', true], ['tem_recebimento', false]), 'com contrato, nenhum recebimento');
});
test('mensagens: texto guarda as marcas e só o que mudou vai para o rascunho', () => {
  const t = { titulo: 'Oi', texto: 'Você cadastrou {cadastrado}.' };
  assert.match(RG.erroTexto(t, 'Oi', 'Pronto.'), /Mantenha \{cadastrado\}/);
  assert.match(RG.erroTexto(t, 'Oi', '<b>{cadastrado}'), /sinais/);
  assert.equal(RG.erroTexto(t, 'Olá', '{cadastrado} pronto'), '');
  const r = new Map();
  const m = { codigo: 'a', textos: [t], perfis: ['admin', 'consulta', 'master', 'operador'] };
  RG.mudar(r, 'mensagem', m, 'textos', [{ ...t }]);
  RG.mudar(r, 'mensagem', m, 'perfis', RG.trocarPerfis(m.perfis, ['admin', 'operador', 'consulta']));
  assert.equal(r.size, 0);
  assert.deepEqual(RG.trocarPerfis(m.perfis, ['admin']), ['admin', 'master']);
  assert.deepEqual(RG.diferencas(m, { textos: [{ ...t, titulo: 'Olá' }] }), ['“Oi” → “Olá”']);
  assert.deepEqual(RG.diferencas(m, { perfis: ['admin', 'master'] }), ['Vê: Administrador, Consulta, Operador → Vê: Administrador']);
});
test('avisos da pessoa: o que impede vem antes, e o desligado na empresa não aparece', () => {
  assert.match(FI.impedimento({ empresa: false, whatsapp: false }), /empresa toda/);
  assert.match(FI.impedimento({ empresa: true, whatsapp: false }), /Sem WhatsApp/);
  assert.equal(FI.impedimento({ empresa: true, whatsapp: true }), '');
  const a = (codigo, tema, empresa) => ({ codigo, tema, empresa });
  assert.deepEqual(FI.avisosPorTema([a(FI.RESUMO, 'Raiz', true), a('x', 'Fiscal', false), a('y', 'Contador', true)]).map(([t, l]) => [t, l.length]), [['Contador', 1]]);
  assert.equal(FI.nomeAviso('Alerta de notas pendentes'), 'Notas pendentes');
});

const FS = await import('../js/fiscal.js');
const fl = (x) => ({ id: x.id ?? 'i', chave: 'cbs_teste', versao: 1, tipo_valor: 'percentual', valor: 0.9, valor_texto: null, status: 'vigente', vigencia_inicio: '2026-01-01', vigencia_fim: null, ...x });
test('fiscal: número é lido como a pessoa escreveu, inclusive 0.9 e 0,9', () => {
  const n = (t, tipo = 'moeda') => FS.lerValor(fl({ tipo_valor: tipo }), t).valor;
  assert.deepEqual([n('0,9'), n('0.9'), n('240.000'), n('240.000,50'), n('240000'), n('0.133')], [0.9, 0.9, 240000, 240000.5, 240000, 0.133]);
  assert.ok(FS.lerValor(fl({}), '120').erro);
  assert.ok(FS.lerValor(fl({}), 'abc').erro);
  assert.ok(FS.lerValor(fl({}), '').erro);
  for (const v of [0.9, 600, 240000, 0.133145]) assert.equal(FS.lerValor(fl({ tipo_valor: 'moeda' }), FS.editavel(fl({ valor: v }))).valor, v);
});
test('fiscal: tabela precisa seguir no formato e com os mesmos campos', () => {
  const t = fl({ tipo_valor: 'texto', valor: null, valor_texto: '{"faixas":[[1,0]],"dependente":2}' });
  assert.equal(FS.mostrar(t), 'Tabela');
  assert.match(FS.lerValor(t, '{"faixas":[]}').erro, /dependente/);
  assert.match(FS.lerValor(t, '{"faixas":').erro, /formato/);
  assert.equal(FS.lerValor(t, FS.editavel(t)).erro, undefined);
});
test('fiscal: escolhe a versão que vale e avisa o fim sem substituta', () => {
  const h = '2026-12-29';
  const [a] = FS.regras([fl({ vigencia_fim: '2026-12-31' })], h);
  assert.deepEqual(a.estado, ['atencao', 'Termina em 31/12']);
  const [b] = FS.regras([fl({ vigencia_fim: '2026-12-31' }), fl({ versao: 2, valor: 8, vigencia_inicio: '2027-01-01' })], h);
  assert.deepEqual([b.atual.valor, b.estado[0], FS.inicioMinimo(b)], [0.9, 'ok', '2027-01-02']);
  const [c] = FS.regras([fl({}), fl({ versao: 2, valor: 8, status: 'revogada', vigencia_inicio: '2027-01-01' })], h);
  assert.equal(c.atual.valor, 0.9);
  assert.equal(FS.regras([fl({ status: 'proposta', valor: null })], h)[0].estado[1], 'Sem valor');
});

const VE = await import('../js/vendas.js');
test('vendas: valor recebido é lido como a pessoa escreveu', () => {
  assert.deepEqual(['149', '149,00', '149.00', '1.497,00', '1.497', '0', '', 'abc', '10,999'].map(VE.lerReais), [149, 149, 149, 1497, 1497, undefined, undefined, undefined, undefined]);
});
test('vendas: só pagamento informado sobe para Hoje', () => {
  const p = (status, x = {}) => ({ status, cliente_nome: 'Casa A', valor: 69, txid: 'RZ1', ...x });
  assert.deepEqual(VE.sinais([p('aguardando_pagamento')]), []);
  const [s] = VE.sinais([p('informado'), p('aguardando_pagamento')]);
  assert.deepEqual([s.nivel, s.linhas.length], ['agora', 1]);
  assert.equal(VE.situacao(p('informado', { liberado_em: 'x' }))[1], 'Já liberado');
});
test('vendas: oferta grava só o que mudou, e o vazio é igual a sem selo', () => {
  const o = { titulo: 'Plus', subtitulo: 'Frase', botao: 'Testar', selo: null, publicada: true };
  assert.deepEqual(VE.mudancas(o, { titulo: 'Plus ', subtitulo: 'Frase', botao: 'Testar', selo: '', publicada: true }), {});
  const m = VE.mudancas(o, { titulo: 'Plus', subtitulo: '', botao: 'Testar', selo: 'Novo', publicada: false });
  assert.deepEqual(m, { subtitulo: '', selo: 'Novo', publicada: false });
  assert.deepEqual(VE.descrever(o, m), ['Frase: “Frase” → “”', 'Selo: “” → “Novo”', 'Sai do site na hora.']);
});

test('atenção: Visão geral que não carregou sobe como urgente, por empresa', () => {
  const [x] = montarAtencao({ sinais: [{ tipo: 'tela_sem_carregar', tone: 'red', titulo: 'Empresa A', subtitulo: '2 de 5 aberturas' }], ia: [], cotas: [] });
  assert.deepEqual([x.nivel, x.titulo, x.linhas], ['agora', 'Visão geral não carregou', [['Empresa A', '2 de 5 aberturas']]]);
});

test('atenção: app lento sobe como urgente, por empresa', () => {
  const [x] = montarAtencao({ sinais: [{ tipo: 'app_lento', tone: 'red', titulo: 'Empresa A', subtitulo: '5 falhas' }], ia: [], cotas: [] });
  assert.deepEqual([x.nivel, x.titulo, x.linhas], ['agora', 'App lento ou com falhas', [['Empresa A', '5 falhas']]]);
});

const CA = await import('../js/catalogos.js');
const painel = () => CA.montar({
  ramos: [['imoveis', 'Imóveis'], ['agro', 'Agro'], ['pecuaria', 'Pecuária']].map(([codigo, nome]) => ({ codigo, nome })), especies: [], controles: [], documentos: [], alteracoes: [],
  tipos: [{ codigo: 'fazenda', nome: 'Fazenda', ramo: 'agro', ramos_extra: ['pecuaria'], por_ramo: { agro: 3, pecuaria: 2 }, modelo_repouso_padrao: 'parado' }, { codigo: 'casa', nome: 'Casa', ramo: 'imoveis', ramos_extra: [], por_ramo: {}, modelo_repouso_padrao: null }],
  usos: [{ codigo: 'aluguel', nome: 'Aluguel', ramo: 'imoveis', por_tipo: { casa: 1 } }, { codigo: 'parado', nome: 'Parado', ramo: 'agro', por_tipo: {} }], ligacoes: [['aluguel', 'casa', true, false], ['parado', 'fazenda', false, true]],
});
test('catálogos: só vai ao banco o que mudou, e vazio é igual a nada', () => {
  const campos = [{ k: 'nome', rot: 'Nome' }, { k: 'x', rot: 'X' }, { k: 'r', rot: 'Ramos', op: [['a', 'Agro'], ['b', 'Obras']] }];
  assert.deepEqual(CA.mudancas(campos, { nome: 'A', x: null, r: ['a', 'b'] }, { nome: 'A', x: '', r: ['b', 'a'] }), {});
  const m = CA.mudancas(campos, { nome: 'A', r: ['a'] }, { nome: 'A', x: '', r: ['a', 'b'] });
  assert.deepEqual(CA.descrever(campos, { r: ['a'] }, m), ['Ramos: Agro → Agro, Obras']);
});
test('catálogos: ramo com bens e uso com bens não saem', () => {
  const c = painel();
  assert.match(CA.travaRamo(c.tipos.get('fazenda'), 'pecuaria'), /2 bens/);
  assert.equal(CA.travaRamo(c.tipos.get('casa'), 'agro'), '');
  assert.match(CA.travaUso(c.usos.get('aluguel'), c.tipos.get('casa'), { uso: false, repouso: false }), /1 bem em Aluguel/);
  assert.match(CA.travaUso(c.usos.get('parado'), c.tipos.get('fazenda'), { uso: true, repouso: false }), /repouso padrão/);
  assert.deepEqual(CA.tiposDoRamo(c, 'pecuaria').map((t) => t.codigo), ['fazenda']);
});
test('catálogos: uso em tipo passa pelos quatro estados e volta', () => {
  let e = { uso: false, repouso: false };
  const v = [1, 2, 3, 4].map(() => { e = CA.proximo(e); return CA.nomeEstado(e); });
  assert.deepEqual(v, ['Uso', 'Repouso', 'Uso e repouso', 'Não vale']);
});
test('catálogos: código, número e lista saem limpos do que foi digitado', () => {
  assert.equal(CA.codigoDe(' Galpão & Silo 2 '), 'galpao_silo_2');
  assert.deepEqual(['', '15', '1,5', 'x'].map(CA.lerInteiro), [null, 15, undefined, undefined]);
  assert.deepEqual(CA.lerLista('a, b;a,, '), ['a', 'b']);
});
test('catálogos: onde vale religa a linha antiga e só cria a que falta', () => {
  assert.deepEqual(CA.pedidosOnde({ onde: [{ id: '1', valor: 'veiculo', ativo: false }, { id: '2', valor: 'agro', ativo: true }, { id: '3', valor: 'vida', ativo: true }] }, 'd', ['veiculo', 'vida', 'outro']),
    [{ id: '1', ativo: true }, { id: '2', ativo: false }, { subtipo_id: 'd', escopo_tipo: 'categoria', escopo_valor: 'outro' }]);
});
test('catálogos: alteração conta o antes e o depois com nomes', () => {
  const a = (detalhe) => CA.alteracao(painel(), { em: 'x', quem: null, detalhe });
  assert.deepEqual(a({ catalogo: 'ativo_tipos', chave: 'casa', mudou: { ramos_extra: { de: [], para: ['agro'] } } }).linhas, ['Também serve em: nada → Agro']);
  assert.deepEqual(a({ catalogo: 'operacao_modelos', chave: 'aluguel', mudou: { tipos: { de: { casa: 'uso' }, para: { casa: 'uso', fazenda: 'uso' } } } }).linhas, ['Fazenda: não valia → uso']);
});

const nav = (hora, item, dados) => ({ ...ev(hora, 'app_nav', item), dados: { canal: 'app', ...dados } });
const tl = (hora, codigo, segundos, via = 'tela') => nav(hora, 'nav.tela', { tela: codigo, segundos, via });
const etapas = (...l) => J.etapasDaSessao(um(...l));

test('navegação conta como uso, sem virar função', () => {
  const s = um(tl('10:00', 'hoje', undefined, 'abertura'), tl('10:09', 'alertas', 540));
  assert.deepEqual([s.resultado, s.minutos, s.funcoes.length], ['olhou', 9, 0]);
  assert.equal(um(tl('10:00', 'hoje', undefined, 'abertura')).resultado, 'entrou');
  assert.equal(um(tl('10:00', 'alertas'), ev('10:01', 'app', 'Recibo')).resultado, 'concluiu');
});
test('o que a Raiz fez pela pessoa não é uso dela', () => {
  assert.equal(montarSessoes([{ ...ev('10:00', 'app', 'Favorito'), dados: { canal: 'claude' } }], ana).length, 0);
});
test('jornada: cada tela, aba e painel é uma etapa, com o próprio tempo', () => {
  const l = etapas(ev('10:00', 'app_login', 'login'), tl('10:00', 'hoje', undefined, 'abertura'), tl('10:01', 'ativos', 60), tl('10:02', 'ativos.ficha-ativo', 3), tl('10:03', 'resumo', 57),
    nav('10:04', 'nav.painel', { tela: 'menu_conta', de: 'resumo' }), tl('10:05', 'socios', 120), tl('10:06', 'ativos.ficha-ativo.movimento', 9));
  assert.deepEqual(l.map((x) => [x.titulo, J.tempoDe(x)]), [['Entrou no app', ''], ['Hoje', '1 min'], ['Patrimônio', '3 s'], ['Ficha do ativo', '57 s'], ['Financeiro: resumo do mês', '2 min'],
    ['Menu das iniciais', 'até 1 min'], ['Financeiro: sócios', '9 s'], ['Ficha do ativo: financeiro', '']]);
  assert.equal(l[5].texto, 'Aberto em Financeiro: resumo do mês.');
});
test('jornada: ficha diz qual bem, e o painel com tempo entra na hora em que abriu', () => {
  const l = etapas(tl('10:00', 'alertas'), nav('10:01', 'nav.tela', { tela: 'ativos.ficha-ativo.movimento', bem: 'Sítio Exemplo', segundos: 60 }), tl('10:03', 'hoje', 120), nav('10:03', 'nav.painel', { tela: 'menu_conta', segundos: 30 }));
  assert.deepEqual(l.map((x) => x.titulo), ['Alertas', 'Sítio Exemplo: financeiro', 'Menu das iniciais', 'Hoje']);
});
test('jornada: aparelho aparece na entrada, e outro aparelho aparece onde mudou', () => {
  const pc = { tipo: 'computador', sistema: 'Windows 11', navegador: 'Edge', instalado: true };
  const l = etapas(ev('10:00', 'app_login', 'login'), nav('10:00', 'nav.tela', { tela: 'hoje', via: 'abertura', aparelho: pc }), nav('10:20', 'nav.tela', { tela: 'alertas', aparelho: { tipo: 'celular', sistema: 'iOS', navegador: 'Safari' } }));
  assert.deepEqual(l.map((x) => x.texto), ['Computador, Windows 11, Edge, app instalado.', '', 'iPhone, Safari.']);
  assert.equal(J.aparelhoEmTexto({ tipo: 'celular', sistema: 'Android', modelo: 'Samsung SM-X1', navegador: 'Chrome' }), 'Celular Samsung SM-X1, Android, Chrome');
});
test('jornada: formulário sem gravar é oportunidade; gravado, não', () => {
  const [, x] = etapas(tl('10:00', 'alertas'), nav('10:02', 'nav.painel', { tela: 'form.novo_recibo', resultado: 'desistiu', segundos: 23 }));
  assert.deepEqual([x.titulo, x.r, x.segundos, x.ops[0].tipo], ['Novo recibo', 'parou', 23, 'sem_salvar']);
  const l = etapas(ev('10:01', 'app', 'Recibo'), nav('10:01', 'nav.painel', { tela: 'form.novo_recibo', resultado: 'gravou', segundos: 40 }));
  assert.deepEqual(l.map((y) => [y.titulo, y.r, y.segundos, y.ops.length]), [['Recibo', 'certo', 40, 0]]);
});
test('jornada: abertura acima de 8 s e visita sem ação são oportunidade', () => {
  const login = (t) => ({ ...ev('10:00', 'app_login', 'login'), dados: { abertura_ms: t } });
  const tipos = (t) => etapas(login(t), tl('10:00', 'hoje', undefined, 'abertura'), tl('10:05', 'alertas', 300)).map((x) => x.ops.map((o) => o.tipo));
  assert.deepEqual(tipos(9900), [['lento'], [], ['sem_acao']]);
  assert.deepEqual(tipos(7900), [[], [], ['sem_acao']]);
});
test('jornada: sem telas gravadas não se diz que a pessoa não fez nada', () => {
  const [x] = etapas(ev('10:00', 'app_login', 'login'));
  assert.deepEqual([x.r, x.ops.length], ['semtela', 0]);
});
test('jornada: menu que levou à função não é etapa; menu abandonado é', () => {
  const menu = { ...ev('10:00', 'bot', 'mensagem', 'menu · aguardando_resposta'), etapa: 'menu_inicial', robo: 'Olá!\n1️⃣ Recibo' };
  assert.deepEqual(etapas(menu, ev('10:01', 'bot', 'Recibo', 'menu')).map((x) => [x.titulo, x.r]), [['Robô: Recibo', 'certo']]);
  assert.deepEqual(etapas(menu).map((x) => [x.r, x.ops.length]), [['parou', 1]]);
});
test('jornada: robô que responde "Não entendi" é erro', () => {
  const [x] = etapas({ ...ev('10:00', 'bot', 'mensagem', 'menu · aguardando_resposta'), etapa: 'outra', robo: 'Não entendi, responda um número.' });
  assert.deepEqual([x.r, x.ops[0].tipo], ['erro', 'sem_resolver']);
});
test('jornada: a função que o robô executou não aparece duas vezes', () => {
  assert.equal(etapas(ev('10:00', 'bot', 'Recibo', 'menu'), { ...ev('10:00', 'app', 'Recibo'), dados: { canal: 'whatsapp_bot' } }).length, 1);
});
test('jornada: empresas ficam em blocos separados, dia mais novo primeiro', () => {
  const a = montarSessoes([ev('10:00', 'app', 'Recibo')], ana);
  const b = montarSessoes([ev('09:00', 'app', 'Recibo')], { ...ana, id: '2', empresa: 'Empresa B' });
  const c = montarSessoes([{ quando: '2026-03-12T10:00:00-03:00', origem: 'app', item: 'Recibo' }], ana);
  assert.deepEqual(J.jornada([...a, ...b, ...c]).map((d) => [d.dia, d.blocos.map((x) => x.empresa)]), [['2026-03-12', ['Empresa A']], ['2026-03-10', ['Empresa B', 'Empresa A']]]);
  assert.deepEqual(J.contar([{ r: 'erro', ops: [1] }, { r: 'certo', ops: [] }]), { etapas: 2, certo: 1, olhou: 0, semtela: 0, ruim: 1, ops: 1 });
  assert.equal(J.duracao(74), '1 min 14 s');
});
test('jornada: lançamento em lote não vira uma etapa por linha', () => {
  const l = etapas(ev('10:00', 'app', 'compra.registrar'), ev('10:00', 'app', 'valor.registrar'), ev('10:00', 'app', 'compra.registrar'), ev('10:20', 'app', 'valor.registrar'));
  assert.deepEqual(l.map((x) => [x.titulo, x.texto]), [['Compra registrar', '2 vezes.'], ['Valor registrar', '2 vezes.']]);
});
test('jornada: escolher a empresa é etapa própria e não conta na abertura do app', () => {
  const login = { ...ev('10:00', 'app_login', 'login'), dados: { abertura_ms: 5500, escolha_ms: 4400, lista_ms: 2700 } };
  const l = etapas(ev('10:00', 'app_login', 'login'), login, tl('10:00', 'hoje', undefined, 'abertura'));
  assert.deepEqual(l.map((x) => [x.titulo, J.tempoDe(x), x.ops.filter((o) => o.tipo === 'lento').length]), [['Abriu o app', '2,7 s', 0], ['Escolheu a empresa', '4,4 s', 0], ['Entrou na empresa', '2,8 s', 0], ['Hoje', '', 0]]);
  assert.equal(new Date(l[0].quando).getTime(), new Date(login.quando).getTime() - 9900);
});

const doDia = (...l) => J.jornada(montarSessoes(l, ana))[0].blocos[0].etapas;
test('relatório: nome, filtros, saída e continuação', () => {
  const l = doDia(nav('10:01', 'nav.tela', { tela: 'relatorios-catalogo', via: 'menu' }), nav('10:03', 'nav.painel', { tela: 'rel.informe_para_o_ir', segundos: 40, usos: ['periodo', 'pessoa'] }),
    nav('10:04', 'nav.painel', { tela: 'rel.informe_para_o_ir', segundos: 20, usos: ['continua', 'pdf'] }));
  const x = l.find((e) => /^Relatório:/.test(e.titulo));
  assert.deepEqual([l.length, x.titulo, x.segundos, x.r, x.texto], [2, 'Relatório: Informe para o IR', 60, 'certo', 'Filtrou por período e pessoa. Gerou o PDF.']);
  assert.equal(nomeDaTela('pnl.tabela_fipe'), 'Tabela FIPE');
});
test('edição diz o nome dos campos, nunca o valor', () => {
  const l = doDia({ ...ev('10:00', 'app', 'Editar ativo'), dados: { bem: 'Fulana', campos: ['cpf', 'data_nascimento'] } }, nav('10:01', 'nav.painel', { tela: 'form.editar_campos_do_ativo', resultado: 'gravou', segundos: 60 }));
  assert.deepEqual([l.length, l[0].texto], [1, 'Fulana. Alterou: CPF e data de nascimento.']);
});
test('entrada gravada duas vezes é uma etapa, mesmo com outra tela no meio', () => {
  const l = doDia({ ...ev('10:00', 'app_login', 'login'), dados: {} }, nav('10:00', 'nav.tela', { tela: 'ativos', via: 'rodape' }), { ...ev('10:00', 'app_login', 'login'), quando: '2026-03-10T10:00:04-03:00', dados: { abertura_ms: 7000, escolha_ms: 3000, lista_ms: 2000 } });
  assert.deepEqual(l.map((e) => e.titulo), ['Abriu o app', 'Escolheu a empresa', 'Entrou na empresa', 'Patrimônio']);
});
test('explicação: título, se ajudou e oportunidade', () => {
  const l = doDia(nav('10:00', 'nav.tela', { tela: 'hoje' }), nav('10:01', 'ajuda.abrir', { tela: 'faq.a_14', titulo: 'Como lanço uma despesa?', via: 'busca' }), nav('10:02', 'ajuda.atalho', { tela: 'faq.a_14', titulo: 'Como lanço uma despesa?', via: 'nao_ajudou' }));
  assert.deepEqual([l.length, l[1].titulo, l[1].r, l[1].ops[0].tipo], [2, 'Explicação: Como lanço uma despesa?', 'parou', 'sem_resolver']);
  assert.deepEqual(maisAbertas([{ acao: 'Como lanço uma despesa?', qtd: 2 }]), [{ nome: 'Como lanço uma despesa?', vezes: 2 }]);
});
const pergunta = (hora, texto, dados = {}) => ({ ...ev(hora, 'app_ia', 'Perguntar à Raiz IA'), pessoa_id: '1', dados: { escreveu: texto, ...dados } });
test('pergunta à Raiz IA mostra o que perguntou e a resposta', () => {
  const l = doDia({ ...ev('10:00', 'app', 'Perguntar à Raiz IA'), dados: {} }, pergunta('10:00', 'como mando o recibo', { sugeriu: ['Como mando o recibo?'] }), pergunta('10:05', 'xpto', { intencoes: ['nao_entendi'] }));
  assert.deepEqual(l.map((e) => [e.pergunta, e.resposta, e.r]), [['como mando o recibo', 'Sugeriu “Como mando o recibo?”.', 'certo'], ['xpto', 'Não entendeu.', 'erro']]);
});
test('frase do robô aparece uma vez e com a resposta', () => {
  const b = (hora, detalhe, dados, robo) => ({ ...ev(hora, 'bot', 'Pendências', detalhe), dados, robo });
  const l = doDia(b('10:00', 'aguardando_resposta', { escreveu: 'o que vence hoje' }, 'Qual empresa?'), b('10:01', null, { escreveu: 'o que vence hoje', criticos: 2, demais: 1 }));
  assert.equal(l[0].pergunta, 'o que vence hoje');
  assert.equal(l[0].passos.filter((p) => p.pessoa).length, 1);
});
test('perguntas sem resposta: não entendeu, repetida e não ajudou', () => {
  const quem = new Map([['1', ana], ['2', { ...ana, id: '2', empresa: 'Empresa B' }]]);
  const r = { intencoes: ['comprovante'] };
  const l = Q.semResposta([pergunta('10:00', 'onde eu encaminho o meu comprovante da empresa', r), { ...pergunta('10:04', 'aonde eu encaminho meu comprovante da empresa', r), pessoa_id: '2' },
    pergunta('12:00', 'como mando o recibo', { sugeriu: ['x'] }), { ...ev('15:00', 'bot', 'mensagem', 'nao_identificado'), pessoa_id: '1', dados: {} }], quem);
  assert.deepEqual(l.map((g) => g.casos.length), [2, 1]);
  assert.equal(l[0].casos[0].pessoa.empresa, 'Empresa B');
  assert.equal(l[0].casos[0].motivo, 'Perguntou 2 vezes seguidas');
  assert.equal(l[1].texto, null);
});
test('acesso por empresa: usar em outra não é "nunca entrou"', () => {
  const p = { pessoa_id: '1', login_id: 'L', email: 'a@x.com', login_email: 'a@x.com', login_ultimo: null };
  const outra = { ...p, pessoa_id: '2', login_ultimo: '2026-03-10T10:00:00Z' };
  assert.deepEqual([A.pendencias(p, [p, outra]).length, A.pendencias(p, [p]).length], [0, 1]);
});
