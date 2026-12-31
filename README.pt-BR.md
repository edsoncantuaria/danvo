# Danvo

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

XML de NF-e aberto como folha conferida. Importe o lote do mês e cada nota mostra a chave de acesso de 44 dígitos decodificada campo a campo (UF, ano/mês, CNPJ do emitente, modelo, série, número, tipo de emissão, código, dígito verificador), com o dígito verificador (módulo 11) conferido, o código de barras, itens com NCM/CFOP, impostos, duplicatas, transporte e eventos. Busca, filtros, relatório de impostos por emitente, status e CFOP e exportação CSV/JSON para o contador.

![Landing do Danvo](docs/assets/landing-inicial-1440.png)
![Lista de notas](docs/assets/sistema-1440.png)
![Folha da nota](docs/assets/folha-1440.png)
![Relatório do período](docs/assets/relatorio-1440.png)
![Folha no celular](docs/assets/folha-390.png)

## O que faz

- Importação em lote (até 50 arquivos de 5 MB) de `nfeProc`, `NFe` solta e `procEventoNFe` (cancelamento, carta de correção). Arquivo ruim volta com o motivo e o resto do lote entra. Duplicada pela chave é avisada; XML com entidades externas é recusado.
- Dígito verificador (módulo 11) conferido na importação e na folha. Cancelamento que chega antes da nota é vinculado quando a nota é importada.
- Lista com busca, filtros (status, emitente, período) em chips removíveis, folha em gaveta com anterior/próxima, download do XML original e impressão própria.
- Arquivar nota com desfazer. Reimportar uma nota arquivada a restaura.
- Relatório de impostos do filtro atual (ICMS, IPI, PIS, COFINS, frete, desconto) por emitente, status e CFOP.
- Exportação de notas ou itens (CSV/JSON) e backup JSON com o XML original.
- Conta, empresa (CNPJ validado, logo com upload), planos com limite mensal de notas, checkout Mercado Pago/Stripe em 1 a 12 vezes ou parcial, webhooks assinados, recuperação de senha por SMTP.
- Tela de planos: trocar de plano, pagar o restante, baixar recibo e cancelar o pedido.
- Com credencial de teste (`sk_test_`/`pk_test_` ou `TEST-`), um aviso ensina a simular o pagamento antes de abrir o checkout. O servidor envia só um booleano.
- Interface em inglês (padrão), português e espanhol, inclusive os erros da API.

Os emitentes dos filtros e do relatório são derivados dos XMLs importados e não têm imagem; só a empresa da conta tem logo.

## Stack

Vue 3 + Vite + TypeScript, Hono no Node 24, `node:sqlite`, `fast-xml-parser`, `unplugin-icons` (MingCute), EB Garamond, Figtree e Space Mono embutidas (sem CDN). Um processo serve a API e o cliente compilado.

## Rodar

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Desenvolvimento: `npm run dev` (Vite na 5173, com proxy de `/api` para a 8787; rode `npm start` junto).

## Configurar

Copie `.env.example` para `.env` (ou defina as variáveis na plataforma). Tudo é por ambiente:

| Variável | Função |
| --- | --- |
| `PORT`, `APP_URL`, `DANVO_DB` | Porta, URL pública, arquivo SQLite |
| `SMTP_HOST/PORT/USER/PASS/FROM` | E-mail de recuperação de senha. Sem isso, a recuperação responde com erro claro |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Checkout Stripe e webhook assinado (`/api/webhooks/stripe`) |
| `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` | Checkout Mercado Pago e webhook assinado (`/api/webhooks/mercadopago`) |
| `DANVO_WEBHOOK_URL`, `DANVO_WEBHOOK_SECRET` | Evento `nfe.imported` assinado, opcional, para integrar cobrança ou contabilidade |

Sem provedor de pagamento, o checkout responde "não configurado"; não existe modo demo nem conta semeada.

### Evento de saída

Com as duas variáveis `DANVO_WEBHOOK_*`, cada nota importada envia um POST com o envelope JSON `{ id, type: "nfe.imported", version: 1, createdAt, data }` e os cabeçalhos `Danvo-Event-Id` (chave de idempotência), `Danvo-Timestamp` e `Danvo-Signature: v1=<hex>`, assinatura HMAC-SHA256 de `timestamp.corpo` com o segredo combinado. A entrega tenta três vezes e nunca trava a importação.

## Deploy

Docker: `docker compose up --build` (dados no volume `danvo-data`). Qualquer host Node 24 serve: `npm ci && npm run build && npm start` atrás de HTTPS, com as variáveis acima e disco persistente para `DANVO_DB`. O cookie de sessão é `Secure` quando a requisição chega por https ou `X-Forwarded-Proto: https`.

## Verificar

```bash
npm run check      # vue-tsc + tsc + eslint
npm test           # Vitest: parser, chave e CNPJ, fluxo da API, isolamento, webhooks
npm run test:e2e   # Playwright: jornada completa, idiomas, movimento reduzido, 390px
npm run screenshots
npm run fixtures   # regenera os XMLs fictícios de NF-e
```
