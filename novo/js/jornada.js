// VERSÃO: v1.0.0 (31/12/2026)
// Transforma uma sessão em etapas que se leem: o que a pessoa fez, se deu certo e se há oportunidade. Módulo puro, com testes.
import { DO_ROBO, NAO_E_TAREFA, estadoDoEvento } from './sessoes.js';
import { areaDaTela, fichaDe, nomeDaTela } from './navegacao.js';
import { conversa, JA_ENTREGOU, OCULTAS } from './conversa.js';
import { casosDaSessao, META_ABERTURA_MS, TIPOS } from './oportunidades.js';

export const SELOS = { certo: 'Deu certo', olhou: 'Só olhou', parou: 'Não concluiu', erro: 'Deu erro', semtela: 'Sem registro de telas' };
export const naoDeuCerto = (x) => x.r === 'parou' || x.r === 'erro';

const CODIGO = /^[a-z_]+(\.[a-z_]+)+$/; // função sem nome no catálogo chega como código
const PASSAGEM_S = 5; // tela aberta por menos que isso é caminho, não etapa
const PAUSA_MS = 5 * 60000; // retomar a mesma conversa depois disso é outra etapa
const ESTADO = { concluiu: 'certo', parou: 'parou', erro: 'erro', nao_entendeu: 'erro' };
const ms = (d) => new Date(d).getTime();
const seg = (v) => (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const curto = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 3).trimEnd()}...` : t);
const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);
const minusculo = (t) => (/\p{Lu}/u.test(t.slice(1)) ? t : t[0].toLowerCase() + t.slice(1));

export function duracao(s) {
  if (!s) return '';
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m >= 10 || s % 60 === 0 ? `${Math.round(s / 60)} min` : `${m} min ${s % 60} s`;
}

// O tempo de uma tela só é conhecido quando a pessoa sai dela, e vem gravado na tela seguinte.
function temposDasTelas(eventos) {
  const telas = eventos.filter((e) => e.item === 'nav.tela');
  return new Map(telas.map((e, i) => [e, telas[i + 1]?.dados?.segundos ?? null]));
}

function entrada(e, etapas) {
  const antes = etapas.at(-1);
  const x = antes?.chave === 'App' ? antes : { chave: 'App', quando: e.quando, titulo: 'Entrou no app', r: 'certo', frases: [], vezes: 0, ultima: 0 };
  if (x !== antes) etapas.push(x);
  // O app grava cada entrada duas vezes no mesmo instante; só a segunda traz o tempo.
  if (ms(e.quando) - x.ultima > 60000) x.vezes += 1;
  x.ultima = ms(e.quando);
  const t = e.dados?.abertura_ms;
  if (t && t > (x.abertura || 0)) { x.abertura = t; x.segundos = Math.round(t / 1000); }
}

function boasVindas(e, etapas) {
  const codigo = e.dados?.tela || '';
  if (/aceite_/.test(codigo)) {
    const x = etapas.findLast((y) => y.chave === 'App');
    if (x) { if (!x.frases.includes('Aceitou os termos.')) x.frases.push('Aceitou os termos.'); return; }
  }
  const titulo = /boas_vindas/.test(codigo) ? 'Boas-vindas' : /aceite_/.test(codigo) ? 'Termos de uso' : `Aviso do app: ${minusculo(nomeDaTela(codigo.replace(/^(onboarding|upsell|adocao)_/, '').replace(/_v\d+$/, '')))}`;
  const frase = { 'comunicacoes.instalou': 'Instalou o app.', 'comunicacoes.concluiu': 'Foi até o fim.' }[e.item] || 'Aceitou.';
  const antes = etapas.at(-1);
  if (antes?.titulo === titulo) {
    if (!antes.frases.includes(frase)) antes.frases.push(frase);
    antes.segundos = Math.round((ms(e.quando) - ms(antes.quando)) / 1000);
  } else etapas.push({ chave: titulo, quando: e.quando, titulo, r: 'certo', frases: [frase] });
}

function tela(e, etapas, tempo) {
  const { tela: codigo, via, bem, oculto } = e.dados || {};
  const antes = etapas.at(-1);
  // A primeira tela depois de entrar faz parte da entrada.
  if (via === 'abertura' && etapas.some((x) => x.chave === 'App')) return;
  const nome = oculto ? 'Saúde' : nomeDaTela(codigo);
  const area = oculto ? 'Saúde' : areaDaTela(codigo);
  const ficha = !oculto && fichaDe(codigo);
  const nova = { chave: `tela:${codigo}`, quando: e.quando, titulo: ficha && bem ? bem : area, area, codigo, telas: [nome], segundos: tempo ?? 0, r: 'olhou', frases: [], passou: [] };
  if (ficha) nova.frases.push(bem ? `Abriu: ${minusculo(nome)}.` : 'O registro não diz qual.');
  const rapida = antes?.telas && antes.r === 'olhou' && !antes.ficha && antes.telas.length === 1 && antes.segundos > 0 && antes.segundos <= PASSAGEM_S && !antes.frases.length;
  // Lista aberta só para chegar à ficha: uma etapa.
  if (antes?.telas && ficha === antes.codigo && antes.telas.length === 1) {
    if (antes.segundos) nova.frases.push(`Chegou por ${antes.area} em ${duracao(antes.segundos)}.`);
    nova.passou = antes.passou; nova.quando = antes.quando;
    etapas.pop();
  } else if (antes?.telas && !ficha && !antes.ficha && antes.area === area) {
    if (!antes.telas.includes(nome)) antes.telas.push(nome);
    antes.segundos += nova.segundos;
    antes.codigo = codigo;
    return;
  } else if (rapida) {
    nova.passou = [...antes.passou, antes.area]; nova.quando = antes.quando;
    etapas.pop();
  }
  nova.ficha = Boolean(ficha);
  etapas.push(nova);
}

function painel(e, etapas) {
  const { tela: codigo = '', resultado, segundos } = e.dados || {};
  const nome = e.dados?.oculto ? 'Saúde' : nomeDaTela(codigo);
  const antes = etapas.at(-1);
  if (!resultado) {
    const frase = `Abriu ${nome}.`;
    if (antes && !antes.eventos) { if (!antes.frases.includes(frase)) antes.frases.push(frase); } else etapas.push({ chave: `tela:${codigo}`, quando: e.quando, titulo: nome, r: 'olhou', frases: [] });
    return;
  }
  const inicio = new Date(ms(e.quando) - (segundos || 0) * 1000).toISOString();
  // Ao gravar, a função também deixa registro: é a mesma etapa.
  if (resultado === 'gravou' && antes?.app && ms(antes.fim) >= ms(inicio) - 5000) { antes.segundos = segundos; antes.quando = inicio; return; }
  etapas.push({
    chave: `form:${codigo}`, quando: inicio, titulo: nome, segundos, frases: [{ gravou: 'Preencheu e gravou.', desistiu: 'Abriu e saiu sem gravar.', erro: 'Tentou gravar e deu erro.' }[resultado]],
    r: { gravou: 'certo', desistiu: 'parou', erro: 'erro' }[resultado],
  });
}

function funcao(e, etapas) {
  // Lançamento em lote alterna funções no mesmo minuto: cada função fica em uma etapa só.
  const antes = etapas.slice(etapas.findLastIndex((x) => !x.app) + 1).findLast((x) => x.chave === e.item && (x === etapas.at(-1) || ms(e.quando) - ms(x.fim) <= 60000));
  const texto = conversa([e])[0]?.texto || e.item;
  const frase = texto === e.item ? '' : `${texto.replace(`${e.item}: `, '')}.`;
  if (antes) {
    antes.vezes += 1; antes.fim = e.quando;
    if (frase && !antes.frases.includes(frase)) antes.frases.push(frase);
    if (e.origem === 'app') antes.r = 'certo';
    return;
  }
  // Leitura por IA é etapa do caminho: só conclui quando a função seguinte grava.
  etapas.push({ chave: e.item, quando: e.quando, fim: e.quando, titulo: e.item, app: true, vezes: 1, r: e.origem === 'app_ia' ? 'olhou' : 'certo', frases: frase ? [frase] : [] });
}

const chaveDoRobo = (e) => (/^nps_/.test(e.etapa || '') ? 'pesquisa de recomendação' : e.item === 'novidades.raiz' ? 'novidade' : /^mensagem/.test(e.item) ? 'mensagem' : e.item);

function robo(e, etapas, desde) {
  const chave = chaveDoRobo(e);
  const antes = etapas.at(-1);
  if (antes?.eventos && antes.robo === chave && ms(e.quando) - ms(antes.eventos.at(-1).quando) <= PAUSA_MS) { antes.eventos.push(e); return; }
  // O menu é só a porta: vira etapa quando a pessoa para nele.
  if (antes?.robo === 'mensagem' && estadoDoEvento(antes.eventos.at(-1)) !== 'nao_entendeu') { desde = antes.quando; etapas.pop(); }
  etapas.push({ robo: chave, quando: desde || e.quando, eventos: [e], frases: [] });
}

function fecharRobo(x) {
  const { eventos: l, robo: chave } = x;
  const passos = conversa(l);
  const estados = l.map(estadoDoEvento);
  const ultimo = estados.at(-1);
  x.segundos = Math.round((ms(l.at(-1).quando) - ms(x.quando)) / 1000);
  x.passos = passos.length > 1 ? passos : [];
  x.chave = chave;
  x.r = ultimo === 'nao_entendeu' || ultimo === 'erro' ? 'erro' : estados.includes('concluiu') ? 'certo' : ESTADO[ultimo];
  const voz = l.some((e) => String(e.detalhe).startsWith('voz')) ? ', por voz' : '';
  if (chave === 'novidade') {
    const nome = String(l[0].robo || '').match(/\*([^*:]+)\*/)?.[1];
    x.chave = 'Novidade do robô';
    x.titulo = `Robô: novidade${nome ? ` “${nome}”` : ''}`;
    x.r = l.length > 1 ? 'certo' : 'parou';
    if (l.length === 1) x.segundos = 0;
    x.frases = [l.length > 1 ? 'Respondeu à novidade.' : 'O robô mostrou a novidade e ficou sem resposta.'];
  } else if (chave === 'pesquisa de recomendação') {
    x.titulo = 'Robô: pesquisa de recomendação';
    x.r = ultimo === 'nao_entendeu' ? 'erro' : JA_ENTREGOU.test(l.at(-1).etapa || '') && String(l.at(-1).detalhe).includes('aguardando_resposta') ? 'parou' : 'certo';
    x.frases = [x.r === 'erro' ? 'Respondeu outra coisa e o robô não entendeu.' : x.r === 'parou' ? 'O robô perguntou a nota e ficou sem resposta.' : 'Respondeu à pesquisa.'];
  } else if (chave === 'mensagem') {
    if (!passos.length) return null;
    x.chave = x.r === 'erro' ? 'Mensagem não entendida' : 'Menu principal';
    x.titulo = x.r === 'erro' ? `Robô: mensagem${voz}` : 'Robô: menu principal';
    x.frases = [x.r === 'erro' ? 'O robô não entendeu o que foi escrito.' : x.r === 'parou' ? 'Abriu o menu e não escolheu nada.' : curto(passos.at(-1).texto)];
  } else {
    x.titulo = `Robô: ${chave}${voz}`;
    const fim = passos.filter((p) => p.quem === 'Robô').at(-1)?.texto || '';
    // Depois de entregar, o robô oferece o próximo passo: o que conta é a entrega.
    const entrega = conversa(l.filter((e) => !JA_ENTREGOU.test(e.etapa || ''))).filter((p) => !p.esperando).at(-1)?.texto || '';
    if (x.r === 'parou') x.frases = [`Parou em “${curto(fim)}”`];
    else if (x.r === 'erro') x.frases = [ultimo === 'erro' ? 'O robô deu erro.' : 'O robô não entendeu.'];
    else x.frases = [/^(Respondeu|Concluiu): |^Encontrou/.test(entrega) || !entrega ? 'Perguntou e o robô respondeu.' : `${curto(entrega).replace(/[.]$/, '')}.`];
  }
  return x;
}

const SEM_NAVEGACAO_ANTES = '2026-12-28';

function fecharApp(x, s, temTelas) {
  if (x.chave === 'App') {
    if (x.vezes > 1) x.titulo = `Entrou no app ${x.vezes} vezes`;
    if (x.abertura) x.frases.unshift(`O Hoje apareceu em ${seg(x.abertura)} s.`);
    if (!temTelas && !s.funcoes.some((f) => f.canal !== 'robô')) {
      x.r = 'semtela';
      x.frases.push(s.dia <= SEM_NAVEGACAO_ANTES ? 'O registro de telas começou em 28/12.' : 'As telas desta visita não foram registradas.');
    }
  } else if (x.telas) {
    const vistas = x.telas.filter((t) => t !== x.area).map((t) => minusculo(t.replace(`${x.area}, `, '')));
    if (vistas.length && !x.ficha) x.frases.unshift(`Viu ${lista(vistas)}.`);
    else if (!x.frases.length) x.frases.push(x.area === 'Hoje' ? 'Voltou ao início.' : 'Abriu a tela.');
    if (x.passou.length) x.frases.push(`Antes, passou por ${lista([...new Set(x.passou)])}.`);
  } else if (x.app && x.vezes > 1) x.frases.unshift(`${x.vezes} vezes.`);
  return x;
}

// Etapas de uma sessão, em ordem. As oportunidades saem da mesma regra dos números do período.
export function etapasDaSessao(s) {
  const etapas = [];
  const tempos = temposDasTelas(s.eventos);
  const temTelas = s.eventos.some((e) => e.item === 'nav.tela' || e.item === 'nav.painel');
  let chegou = null; // a mensagem da pessoa fica em um registro interno, antes da resposta do robô
  for (const e of s.eventos) {
    if (e.origem === 'app_login') entrada(e, etapas);
    else if (e.origem === 'app_nav') {
      if (e.item === 'nav.tela') tela(e, etapas, tempos.get(e)); else if (e.item === 'nav.painel') painel(e, etapas); else boasVindas(e, etapas);
    } else if (e.origem === 'bot') {
      if (OCULTAS.has(e.etapa)) { chegou ??= e.quando; continue; }
      if (NAO_E_TAREFA.has(e.item) && e.item !== 'novidades.raiz' && !/^nps_/.test(e.etapa || '')) continue;
      robo(e, etapas, chegou);
      chegou = null;
    } else if (e.origem !== 'comunicacao' && !NAO_E_TAREFA.has(e.item)) {
      // O robô também grava a função que executou: já está na conversa.
      if (DO_ROBO.has(e.dados?.canal) && etapas.at(-1)?.eventos) continue;
      funcao(e, etapas);
    }
  }
  const prontas = etapas.map((x) => (x.eventos ? fecharRobo(x) : fecharApp(x, s, temTelas))).filter(Boolean)
    .map((x) => ({ chave: x.chave, quando: x.quando, titulo: CODIGO.test(x.titulo) ? nomeDaTela(x.titulo) : x.titulo, r: x.r, segundos: x.segundos || 0, texto: x.frases.join(' '), passos: x.passos || [], ops: [] }));
  for (const [tipo, onde, texto] of casosDaSessao(s)) {
    const alvo = tipo === 'sem_acao' ? prontas.at(-1) : prontas.findLast((x) => x.chave === onde) || prontas.at(-1);
    alvo?.ops.push({ tipo, texto: tipo === 'lento' ? `Demorou para abrir. A meta é ${META_ABERTURA_MS / 1000} s.` : /[.”]$/.test(texto) ? texto : `${texto}.` });
  }
  return prontas;
}

// Um bloco por dia e, dentro dele, um por empresa: empresas nunca se somam.
export function jornada(sessoes) {
  const dias = new Map();
  for (const s of [...sessoes].sort((a, b) => ms(a.inicio) - ms(b.inicio))) {
    const etapas = etapasDaSessao(s);
    if (!etapas.length) continue;
    const dia = dias.get(s.dia) || new Map();
    const k = `${s.pessoa.empresa}|${s.pessoa.chave}`;
    const b = dia.get(k) || { empresa: s.pessoa.empresa, pessoa: s.pessoa, etapas: [] };
    b.etapas.push(...etapas);
    dia.set(k, b);
    dias.set(s.dia, dia);
  }
  return [...dias].map(([dia, m]) => ({ dia, blocos: [...m.values()] })).sort((a, b) => (a.dia < b.dia ? 1 : -1));
}

export function contar(etapas) {
  const n = (r) => etapas.filter((x) => x.r === r).length;
  return { etapas: etapas.length, certo: n('certo'), olhou: n('olhou'), semtela: n('semtela'), ruim: n('parou') + n('erro'), ops: etapas.filter((x) => x.ops.length).length };
}

// O dia inteiro em texto, para levar à conversa com o Claude.
export function emTexto(nome, dataPorExtenso, blocos, horaDe) {
  return blocos.map((b) => `${nome}, ${b.empresa}, ${dataPorExtenso}\n${b.etapas.map((x) => `- ${horaDe(x.quando)} ${x.titulo} [${SELOS[x.r]}${x.segundos ? `, ${duracao(x.segundos)}` : ''}] ${x.texto}${x.ops.map((o) => ` OPORTUNIDADE (${TIPOS[o.tipo].nome.toLowerCase()}): ${o.texto}`).join('')}`).join('\n')}`).join('\n\n');
}
