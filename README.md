# Fisio Sistema (nome provisório)

Plataforma para fisioterapeutas autônomos e clínicas: avaliações, evoluções, agenda, controle de carga e financeiro.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run emuladores` | Liga o Firebase simulado (login, banco, arquivos); painel em http://localhost:4000 |
| `npm run dev` | Abre o app em http://localhost:5173 (com os emuladores ligados) |
| `npm test` | Roda os testes automáticos (regras financeiras, cores) |
| `npm run test:regras` | Testa as regras de segurança no Firebase simulado |
| `npm run build` | Gera a versão para publicar (pasta `dist`) |

Para desenvolver: rode `npm run emuladores` e, em outro terminal, `npm run dev`. Requer Node e Java 21.

## Organização

- `src/domain/financeiro/` — regras financeiras (pacotes, competência, faltas, comissões, fechamento), sem dependência de tela, com testes em `financeiro.test.ts`.
- `src/auth/`, `src/clinica/` — login, criação e ajustes da clínica.
- `src/pages/` — telas.
- `src/layouts/` — menu lateral (computador) e barra inferior (celular).
- `src/config/produto.ts` — nome e cor padrão do produto.
- `firestore.rules`, `storage.rules` — regras de segurança (testadas em `regras/`).

Valores em dinheiro são sempre guardados em centavos (números inteiros).
