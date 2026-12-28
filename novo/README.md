# Raiz Gestão, console novo

Versão 1.2.0. Vive em `/novo/` ao lado do console atual, que segue valendo até a troca.

- **Só leitura.** `js/banco.js` tem a lista fechada das funções que podem ser chamadas. Algumas registram a consulta em `gestao.log_acoes`.
- **Acesso.** O mesmo login do Raiz. Quem decide é o banco, por `fn_sou_master`.
- **Sem etapa de montagem.** HTML, CSS e módulos JavaScript. A biblioteca do Supabase fica fixa em `vendor/` (2.121.0).
- **Repositório público.** Nenhum nome de cliente, dado real ou senha entra aqui, nem em teste.

| Pasta | O que tem |
|---|---|
| `js/sessoes.js`, `js/pessoas.js`, `js/atencao.js`, `js/conversa.js` | Regras puras, com testes |
| `js/telas/` | Uma tela por arquivo |
| `testes/` | `node --test novo/testes/*.test.mjs` |
