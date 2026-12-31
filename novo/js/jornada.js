// VERSÃO: v1.3.0 (31/12/2026)
// Transforma uma sessão em etapas que se leem: o que a pessoa fez, se deu certo e se há oportunidade. Módulo puro, com testes.
import { DO_ROBO, NAO_E_TAREFA, estadoDoEvento, iaNaoSoube, perguntou } from './sessoes.js';
import { nomeDaTela, nomeDoCampo, tituloDaTela } from './navegacao.js';
import { conversa, JA_ENTREGOU, OCULTAS, respostaDaIa } from './conversa.js';
import { casosDaSessao, META_ABERTURA_MS, TIPOS } from './oportunidades.js';

export const SELOS = { certo: 'Deu certo', olhou: 'Só olhou', parou: 'Não concluiu', erro: 'Deu erro', semtela: 'Sem registro de telas' };
export const naoDeuCerto = (x) => x.r === 'parou' || x.r === 'erro';

const CODIGO = /^[a-z_]+(\.[a-z_]+)+$/; // função sem nome no catálogo chega como código
const PAUSA_MS = 5 * 60000; // retomar a mesma conversa depois disso é outra etapa
const ESTADO = { concluiu: 'certo', parou: 'parou', erro: 'erro', nao_entendeu: 'erro' };
const ms = (d) => new Date(d).getTime();
const seg = (v) => (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const curto = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 3).trimEnd()}...` : t);

export function duracao(s) {
  if (!s) return '';
  if (s < 10) return `${s.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`;
  s = Math.round(s);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m >= 10 || s % 60 === 0 ? `${Math.round(s / 60)} min` : `${m} min ${s % 60} s`;
}

// Quanto durou cada tela ou painel. O tempo de uma tela só é conhecido quando a pessoa sai dela, e vem gravado na tela seguinte.
function tempos(eventos) {
  const m = new Map();
  const telas = eventos.filter((e) => e.item === 'nav.tela');
  telas.forEach((e, i) => m.set(e, { s: telas[i + 1]?.dados?.segundos ?? 0 }));
  // Registro antigo de painel não tem tempo: vale, no máximo, até o próximo registro do app.
  eventos.forEach((e, i) => {
    if (e.item !== 'nav.painel') return;
    if (e.dados?.segundos != null) { m.set(e, { s: e.dados.segundos }); return; }
    const seguinte = eventos.slice(i + 1).find((x) => x.origem === 'app_nav');
    m.set(e, { s: seguinte ? Math.round((ms(seguinte.quando) - ms(e.quando)) / 1000) : 0, ate: true });
  });
  return m;
}

function entrada(e, etapas) {
  const antes = etapas.findLast((y) => y.chave === 'App');
  const t = e.dados?.abertura_ms;
  // O app grava cada entrada duas vezes; só a segunda traz o tempo, e a pessoa pode já ter mudado de tela.
  const mesma = antes && !antes.abertura && t && ms(e.quando) - ms(antes.quando) <= 60000;
  const x = mesma ? antes : { chave: 'App', quando: e.quando, titulo: 'Entrou no app', r: 'certo', frases: [] };
  if (!mesma) etapas.push(x);
  if (!t) return;
  x.abertura = t; x.segundos = Math.round(t / 1000);
  const { escolha_ms: escolha, lista_ms: lista } = e.dados;
  if (escolha == null || lista == null) return;
  // Quem tem mais de uma empresa: abrir o app, escolher e carregar são etapas separadas. O registro sai quando o Hoje aparece.
  const inicio = ms(e.quando) - t - escolha;
  const em = (v) => new Date(inicio + v).toISOString();
  etapas.splice(etapas.indexOf(x), 1);
  etapas.push(
    { chave: 'App', quando: em(0), titulo: 'Abriu o app', r: 'certo', frases: ['Até a lista de empresas aparecer.'], segundos: lista / 1000 },
    { chave: 'Escolha', quando: em(lista), titulo: 'Escolheu a empresa', r: 'certo', frases: [], segundos: escolha / 1000 },
    { chave: 'App', quando: em(lista + escolha), titulo: 'Entrou na empresa', r: 'certo', frases: [`Até o Hoje aparecer. O app levou ${seg(t)} s no total, sem contar a escolha.`], segundos: (t - lista) / 1000, abertura: t, dividida: true },
  );
}

const AVISOS = {
  onboarding_aceite_termos_uso: 'Aceitou os termos de uso', onboarding_aceite_politica_privacidade: 'Aceitou a política de privacidade',
  onboarding_aceite_termo_beta: 'Aceitou o termo do beta',
};
function boasVindas(e, etapas) {
  const codigo = String(e.dados?.tela || '').replace(/_v\d+$/, '');
  const nome = /boas_vindas/.test(codigo) ? 'boas-vindas' : `aviso ${nomeDaTela(codigo.replace(/^(onboarding|upsell|adocao)_/, '')).toLowerCase()}`;
  const titulo = AVISOS[codigo] || { 'comunicacoes.instalou': 'Instalou o app', 'comunicacoes.concluiu': `Concluiu: ${nome}` }[e.item] || `Aceitou: ${nome}`;
  etapas.push({ chave: titulo, quando: e.quando, titulo, r: 'certo', frases: [] });
}

function tela(e, etapas, tempo) {
  const { tela: codigo, bem, oculto } = e.dados || {};
  const nome = oculto ? 'Saúde' : tituloDaTela(codigo);
  const x = { chave: `tela:${codigo}`, quando: e.quando, titulo: nome, segundos: tempo.s, r: 'olhou', frases: [] };
  if (/^ativos\.ficha-ativo/.test(codigo || '')) {
    if (bem) { x.titulo = nome.replace('Ficha do ativo', bem); x.frases.push('Ficha do ativo.'); } else x.frases.push('O registro não diz qual.');
  }
  etapas.push(x);
}

const emLista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);
const FILTROS = {
  periodo: 'período', pessoa: 'pessoa', conta: 'conta', ramo: 'ramo', bem: 'bem', lote: 'lote', funcionario: 'funcionário', visao: 'visão', valores: 'mostrar valores',
  ajuste: 'ajuste', dependentes: 'dependentes', empreendimento: 'empreendimento', situacao: 'situação',
};
const SAIDAS = { pdf: 'Gerou o PDF.', planilha: 'Baixou a planilha.', compartilhar: 'Compartilhou.' };
function relatorio(e, etapas) {
  const { tela: codigo, segundos = 0, usos = [], de } = e.dados;
  const continua = usos.includes('continua') && etapas.findLast((x) => x.chave === `tela:${codigo}`);
  const x = continua || { chave: `tela:${codigo}`, quando: new Date(ms(e.quando) - segundos * 1000).toISOString(), titulo: tituloDaTela(codigo), segundos: 0, usos: new Set() };
  x.segundos += segundos;
  usos.forEach((u) => x.usos.add(u));
  const filtros = Object.keys(FILTROS).filter((u) => x.usos.has(u)).map((u) => FILTROS[u]);
  const saidas = Object.keys(SAIDAS).filter((u) => x.usos.has(u));
  x.r = saidas.length ? 'certo' : 'olhou';
  x.frases = [filtros.length ? `Filtrou por ${emLista(filtros)}.` : 'Não trocou os filtros.', ...(saidas.length ? saidas.map((u) => SAIDAS[u]) : ['Não exportou.'])];
  if (!segundos) x.frases.shift();
  if (!continua) etapas.push(x);
}

const CHEGOU = { pergunta: 'Apareceu depois de uma pergunta na barra.', busca: 'Achou pela busca.', ia: 'A Raiz IA sugeriu.', veja: 'Chegou por “Veja também”.' };
const DEPOIS = { ajudou: ['certo', 'Disse que ajudou.'], nao_ajudou: ['parou', 'Disse que não ajudou.'], atalho: ['certo', 'Usou o atalho da resposta.'], video: ['certo', 'Viu o vídeo.'] };
function explicacao(e, etapas) {
  const { tela: codigo, titulo, via } = e.dados || {};
  if (codigo === 'faq.inicio') return;
  const depois = e.item === 'ajuda.atalho' && DEPOIS[via];
  let x = depois && etapas.findLast((y) => y.ajuda && ms(e.quando) - ms(y.quando) < 600000);
  if (!x) { x = { chave: `ajuda:${codigo}`, quando: e.quando, titulo: `Explicação: ${titulo || nomeDaTela(codigo)}`, r: 'olhou', ajuda: true, frases: CHEGOU[via] ? [CHEGOU[via]] : [] }; etapas.push(x); }
  if (depois) { if (x.r !== 'parou') [x.r] = depois; x.chave = `ajuda:${codigo}`; x.frases.push(depois[1]); }
}

function painel(e, etapas, tempo) {
  if (/^rel\./.test(e.dados?.tela || '')) { relatorio(e, etapas); return; }
  const { tela: codigo = '', resultado, segundos, de } = e.dados || {};
  const nome = e.dados?.oculto ? 'Saúde' : tituloDaTela(codigo);
  // Com tempo gravado, o registro sai quando o painel fecha.
  const inicio = segundos != null ? new Date(ms(e.quando) - segundos * 1000).toISOString() : e.quando;
  // Ao gravar, a função também deixa registro: é a mesma etapa.
  const igual = resultado === 'gravou' && etapas.findLast((x) => x.app && ms(x.fim) >= ms(inicio) - 5000);
  if (igual) { igual.segundos = segundos; igual.quando = inicio; return; }
  const frase = { gravou: 'Preencheu e gravou.', desistiu: 'Abriu e saiu sem gravar.', erro: 'Tentou gravar e deu erro.' }[resultado] || (de && !e.dados.oculto ? `Aberto em ${tituloDaTela(de)}.` : '');
  etapas.push({
    chave: `${resultado ? 'form' : 'tela'}:${codigo}`, quando: inicio, titulo: nome, segundos: tempo.s, ate: tempo.ate, frases: frase ? [frase] : [],
    r: { gravou: 'certo', desistiu: 'parou', erro: 'erro' }[resultado] || 'olhou',
  });
}

export function aparelhoEmTexto(a) {
  if (!a) return '';
  const nome = a.sistema === 'iOS' ? 'iPhone' : a.sistema === 'iPadOS' ? 'iPad' : [{ celular: 'Celular', tablet: 'Tablet', computador: 'Computador' }[a.tipo], a.modelo].filter(Boolean).join(' ');
  return [nome, /^iP/.test(nome) ? null : a.sistema, a.navegador, a.instalado ? 'app instalado' : null].filter(Boolean).join(', ');
}

function perguntaNoApp(e, etapas) {
  const antes = etapas.at(-1);
  const x = { chave: e.item, quando: e.quando, fim: e.quando, titulo: e.item, app: true, vezes: 1, r: iaNaoSoube(e) ? 'erro' : 'certo', frases: [], pergunta: e.dados.escreveu, resposta: respostaDaIa(e), quem: 'Raiz IA' };
  // O uso da cota é gravado um instante antes ou depois da pergunta: é a mesma etapa.
  if (antes?.app && antes.chave === e.item && !antes.pergunta && ms(e.quando) - ms(antes.fim) <= 15000) etapas.pop();
  etapas.push(x);
}

function funcao(e, etapas) {
  if (perguntou(e)) { perguntaNoApp(e, etapas); return; }
  // Lançamento em lote alterna funções no mesmo minuto: cada função fica em uma etapa só.
  const antes = etapas.slice(etapas.findLastIndex((x) => !x.app) + 1).findLast((x) => x.chave === e.item && (x === etapas.at(-1) || ms(e.quando) - ms(x.fim) <= 60000));
  const texto = conversa([e])[0]?.texto || e.item;
  const campos = e.dados?.campos;
  const alterou = campos && (campos.length ? `Alterou: ${emLista([...new Set(campos.map(nomeDoCampo))])}.` : 'Gravou sem mudar nenhum campo.');
  const frase = [texto === e.item ? '' : `${texto.replace(`${e.item}: `, '')}.`, alterou].filter(Boolean).join(' ');
  if (antes) {
    if (!antes.pergunta) antes.vezes += 1; antes.fim = e.quando;
    if (frase && !antes.frases.includes(frase)) antes.frases.push(frase);
    if (e.origem === 'app' && !antes.pergunta) antes.r = 'certo';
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
  x.pergunta = l.find((e) => e.dados?.escreveu)?.dados.escreveu;
  x.quem = 'Robô';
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
    else x.frases = [/^(Respondeu|Concluiu): |^Encontrou/.test(entrega) || !entrega ? (x.pergunta ? 'Respondeu. O texto da resposta não fica guardado.' : 'Perguntou e o robô respondeu.') : `${curto(entrega).replace(/[.]$/, '')}.`];
  }
  if (x.pergunta) { x.resposta = x.frases.join(' '); x.frases = []; }
  return x;
}

const SEM_NAVEGACAO_ANTES = '2026-12-28';

function fecharApp(x, s, temTelas) {
  if (x.chave === 'App') {
    if (x.abertura && !x.dividida) x.frases.unshift(`O Hoje apareceu em ${seg(x.abertura)} s.`);
    if (!temTelas && !s.funcoes.some((f) => f.canal !== 'robô')) {
      x.r = 'semtela';
      x.frases.push(s.dia <= SEM_NAVEGACAO_ANTES ? 'O registro de telas começou em 28/12.' : 'As telas desta visita não foram registradas.');
    }
  } else if (x.app && x.vezes > 1) x.frases.unshift(`${x.vezes} vezes.`);
  if (x.aparelho) x.frases.unshift(`${x.aparelho}.`);
  return x;
}

// Etapas de uma sessão, em ordem. As oportunidades saem da mesma regra dos números do período.
export function etapasDaSessao(s) {
  const etapas = [];
  const duracoes = tempos(s.eventos);
  const temTelas = s.eventos.some((e) => e.item === 'nav.tela' || e.item === 'nav.painel');
  let chegou = null; // a mensagem da pessoa fica em um registro interno, antes da resposta do robô
  for (const e of s.eventos) {
    if (e.origem === 'app_login') entrada(e, etapas);
    else if (e.origem === 'app_nav') {
      if (String(e.item).startsWith('ajuda.')) explicacao(e, etapas);
      else if (e.item === 'nav.tela') tela(e, etapas, duracoes.get(e)); else if (e.item === 'nav.painel') painel(e, etapas, duracoes.get(e));
      else if (e.item === 'nav.lento') etapas.push({ chave: 'lento', quando: e.quando, titulo: 'Tela demorou ou falhou ao carregar', r: 'erro', frases: e.dados?.tela ? [`Em ${tituloDaTela(e.dados.tela)}.`] : [] });
      else boasVindas(e, etapas);
      const texto = aparelhoEmTexto(e.dados?.aparelho);
      if (texto) (etapas.findLast((x) => x.chave === 'App' && !x.dividida && ms(e.quando) - ms(x.quando) < 300000) || etapas.at(-1)).aparelho = texto;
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
    .map((x) => ({ chave: x.chave, quando: x.quando, titulo: CODIGO.test(x.titulo) ? nomeDaTela(x.titulo) : x.titulo, r: x.r, segundos: x.segundos || 0, ate: Boolean(x.ate && x.segundos), texto: x.frases.join(' '), pergunta: x.pergunta || '', resposta: x.resposta || '', quem: x.quem || '', passos: x.passos || [], ops: [] }))
    .sort((a, b) => ms(a.quando) - ms(b.quando));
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

export const tempoDe = (x) => `${x.ate ? 'até ' : ''}${duracao(x.segundos)}`;

// O dia inteiro em texto, para levar à conversa com o Claude.
export function emTexto(nome, dataPorExtenso, blocos, horaDe) {
  return blocos.map((b) => `${nome}, ${b.empresa}, ${dataPorExtenso}\n${b.etapas.map((x) => `- ${horaDe(x.quando)} ${x.titulo} [${SELOS[x.r]}${x.segundos ? `, ${tempoDe(x)}` : ''}] ${[x.pergunta && `Perguntou: “${x.pergunta}”. ${x.quem}: ${x.resposta}`, x.texto].filter(Boolean).join(' ')}${x.ops.map((o) => ` OPORTUNIDADE (${TIPOS[o.tipo].nome.toLowerCase()}): ${o.texto}`).join('')}`).join('\n')}`).join('\n\n');
}
