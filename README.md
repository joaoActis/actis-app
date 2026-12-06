# Fisio Sistema (nome provisÃ³rio)

Plataforma para fisioterapeutas autÃ´nomos e clÃ­nicas: avaliaÃ§Ãµes, evoluÃ§Ãµes, agenda, controle de carga e financeiro.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependÃªncias |
| `npm run dev` | Abre o app em http://localhost:5173 |
| `npm test` | Roda os testes automÃ¡ticos |
| `npm run build` | Gera a versÃ£o para publicar (pasta `dist`) |

## OrganizaÃ§Ã£o

- `src/domain/financeiro/` â€” regras financeiras (pacotes, competÃªncia, faltas, comissÃµes, fechamento), sem dependÃªncia de tela, com testes em `financeiro.test.ts`.
- `src/pages/` â€” telas.
- `src/layouts/` â€” menu lateral (computador) e barra inferior (celular).
- `src/config/produto.ts` â€” nome e cor padrÃ£o do produto.
- `src/auth/`, `src/clinica/` — login, criação e ajustes da clínica.
- `firestore.rules`, `storage.rules` — regras de segurança (testadas em `regras/`).

Para desenvolver: rode `npm run emuladores` e, em outro terminal, `npm run dev`. Requer Java 21.

Valores em dinheiro sÃ£o sempre guardados em centavos (nÃºmeros inteiros).
