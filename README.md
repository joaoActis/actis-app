# Fisio Sistema (nome provisório)

Plataforma para fisioterapeutas autônomos e clínicas: avaliações, evoluções, agenda, controle de carga e financeiro.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Abre o app em http://localhost:5173 |
| `npm test` | Roda os testes automáticos |
| `npm run build` | Gera a versão para publicar (pasta `dist`) |

## Organização

- `src/domain/financeiro/` — regras financeiras (pacotes, competência, faltas, comissões, fechamento), sem dependência de tela, com testes em `financeiro.test.ts`.
- `src/pages/` — telas.
- `src/layouts/` — menu lateral (computador) e barra inferior (celular).
- `src/config/produto.ts` — nome e cor padrão do produto.

Valores em dinheiro são sempre guardados em centavos (números inteiros).
