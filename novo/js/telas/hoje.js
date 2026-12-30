// VERSÃO: v1.4.0 (29/12/2026)
import { ler } from '../banco.js';
import { montarAtencao, NIVEIS } from '../atencao.js';
import { sinais as sinaisPlataforma } from '../plataforma.js';
import { sinais as sinaisVendas } from '../vendas.js';
import { carregarUso } from '../uso-dados.js';
import { naSemana, resumo, somaDias, diaLocal } from '../sessoes.js';
import { montarOportunidades, TIPOS } from '../oportunidades.js';
import { $, esc, dolar, plural, falha, espera, copiar } from '../ui.js';

let itens = [];

// Cada assunto é uma linha: título e quantidade. O resto só aparece ao tocar.
const assunto = (x) => `<details class="assunto"><summary><span>${esc(x.titulo)}</span><b>${x.linhas.length}</b></summary>
  <ul class="detalhe">${x.linhas.map((l) => `<li><b>${esc(l[0])}</b> ${esc(l[1])}</li>`).join('')}</ul>
  <button data-a="levar" data-i="${itens.indexOf(x)}">Levar ao Claude</button></details>`;

const grupo = ([nivel, n]) => {
  const l = itens.filter((x) => x.nivel === nivel);
  return l.length ? `<h2 class="nivel"><span class="etiqueta ${nivel}">${n.nome}</span></h2>${l.map(assunto).join('')}` : '';
};

const numero = (valor, rotulo) => `<div><strong>${valor}</strong><span>${rotulo}</span></div>`;

export async function telaHoje(alvo, eu, aindaAqui) {
  alvo.innerHTML = `<h1 id="t-hoje">Hoje</h1><div class="numeros"><div id="b-uso" class="par">${espera('Lendo')}</div><div id="b-ia" class="par">${espera('Lendo')}</div></div><section aria-label="Assuntos" id="b-atencao"></section><section aria-label="Oportunidades" id="b-op"></section>`;
  const hoje = diaLocal(new Date());
  const erros7d = ler('fn_saude_erros_agrupados', { p_data_inicio: somaDias(hoje, -6), p_data_fim: hoje, p_cliente_id: null, p_pessoa_id: null });
  const uso = carregarUso(eu);
  uso.catch(() => {});

  const [sinais, ia, cotas, erros, plat, pag] = await Promise.allSettled([ler('fn_cockpit_atencao'), ler('fn_ia_saude_painel'), ler('fn_empresas_em_limite'), erros7d, ler('fn_plataforma_painel'), ler('fn_gestao_pagamentos_pendentes_v2')]);
  if (!aindaAqui()) return;
  const v = (r) => (r.status === 'fulfilled' ? r.value : []);
  itens = montarAtencao({ sinais: v(sinais), ia: v(ia), cotas: v(cotas), extras: [...sinaisVendas(v(pag)), ...(plat.status === 'fulfilled' ? sinaisPlataforma(plat.value) : [])] });
  const falhas = [[sinais, 'licenças, acessos e notas'], [ia, 'a situação da IA'], [cotas, 'os limites dos planos'], [plat, 'as rotinas e os vencimentos'], [pag, 'os pagamentos de licença']].filter(([r]) => r.status === 'rejected');
  const urgentes = itens.filter((x) => x.nivel === 'agora').length;
  $('#t-hoje').textContent = falhas.length ? 'Leitura incompleta' : urgentes ? plural(urgentes, 'urgente', 'urgentes') : 'Nada urgente';
  $('#b-atencao').innerHTML = falhas.map(([r, q]) => falha(q, r.reason)).join('')
    + Object.entries(NIVEIS).map(grupo).join('');

  const gasto = v(ia).reduce((t, p) => t + Number(p.gasto_mes_usd || 0), 0);
  const total = v(erros).reduce((t, e) => t + Number(e.ocorrencias), 0);
  $('#b-ia').innerHTML = numero(ia.status === 'fulfilled' ? dolar(gasto) : 'sem leitura', 'IA no mês')
    + numero(erros.status === 'fulfilled' ? total : 'sem leitura', 'erros em 7 dias');

  try {
    const d = await uso;
    if (!aindaAqui()) return;
    const r = resumo(naSemana(d.sessoes, d.semanas.at(-1)));
    $('#b-uso').innerHTML = numero(r.pessoas, r.pessoas === 1 ? 'pessoa na semana' : 'pessoas na semana') + numero(`${r.concluidas}/${r.sessoes}`, 'sessões concluídas');
    const op = montarOportunidades([...naSemana(d.sessoes, d.semanas.at(-1)), ...naSemana(d.sessoes, d.semanas.at(-2))]);
    $('#b-op').innerHTML = op.length ? `<h2 class="nivel"><span class="etiqueta">Oportunidades</span></h2><details class="assunto"><summary><span>Uso que não fluiu, em 2 semanas</span><b>${op.length}</b></summary>
      <ul class="detalhe">${op.map((x) => `<li><b>${esc(x.funcao)}</b> ${TIPOS[x.tipo].nome.toLowerCase()}</li>`).join('')}</ul><button data-a="ir" data-k="uso">Ver em Uso</button></details>` : '';
  } catch { if (aindaAqui()) $('#b-uso').innerHTML = numero('sem leitura', 'uso da semana'); }
}

export function levarAoClaude(i) {
  const x = itens[i];
  copiar(`Assunto do console Raiz Gestão: ${x.titulo}\nNível: ${NIVEIS[x.nivel].nome}\n${x.texto}\n\n${x.linhas.map((l) => `- ${l[0]}: ${l[1]}`).join('\n')}\n\nInvestigue a causa no banco, só lendo, e me proponha o que fazer.`);
}
