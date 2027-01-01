# Raiz Gestão, console novo

Versão 1.25.0. Vive em `/novo/` ao lado do console atual, que segue valendo até a troca.

- **Listas fechadas.** `js/banco.js` separa o que pode ser lido do que pode ser gravado. Hoje e Uso só leem; as outras abas gravam, sempre com confirmação.
- **Acesso.** O mesmo login do Raiz. Quem decide é o banco, por `fn_sou_master`.
- **Sem etapa de montagem.** HTML, CSS e módulos JavaScript. A biblioteca do Supabase fica fixa em `vendor/` (2.121.0).
- **Repositório público.** Nenhum nome de cliente, dado real ou senha entra aqui, nem em teste.

| Pasta | O que tem |
|---|---|
| `js/sessoes.js`, `js/pessoas.js`, `js/atencao.js`, `js/conversa.js`, `js/oportunidades.js`, `js/navegacao.js`, `js/empresas.js`, `js/acessos.js`, `js/planos.js`, `js/demandas.js`, `js/regras.js`, `js/plataforma.js`, `js/ficha.js`, `js/fiscal.js`, `js/vendas.js`, `js/catalogos.js`, `js/jornada.js` | Regras puras, com testes |
| `js/telas/` | Uma tela por arquivo |
| `testes/` | `node --test novo/testes/*.test.mjs` |
