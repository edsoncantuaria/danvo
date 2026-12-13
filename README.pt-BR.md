# Kevlo

Solto o XML da NF-e e leio a nota inteira como folha fiscal: emitente, destinatário, itens densos com NCM/CFOP, imposto por item e por total, duplicatas, transporte, carimbo do protocolo e código de barras da chave de acesso. Importo um arquivo ou o lote do mês, busco, filtro por status e período, somo impostos por CFOP e exporto CSV/JSON para o meu contador.

![Landing do Kevlo](docs/assets/landing-1440.png)
![Folha fiscal](docs/assets/folha-1440.png)
![Relatório do período](docs/assets/relatorio-1440.png)
![Folha no celular](docs/assets/folha-390.png)

## O que faz

- Importação em lote de `nfeProc`, `NFe` solta e `procEventoNFe` (cancelamento, carta de correção), com erro por arquivo, duplicidade pela chave e recusa de XXE.
- Validação da chave de acesso (44 dígitos, dígito verificador módulo 11), carimbo de protocolo/status: autorizada, cancelada, denegada, aguardando.
- Folha DANFE-like com código de barras Code128, folha de impressão própria, busca, filtros por status/período com calendário próprio, ordenação e totais do período.
- Relatório de impostos por período e CFOP; exportação CSV/JSON de notas e itens.
- Conta, empresa com logo (upload próprio, prévia, magic bytes), planos com limite mensal de notas, checkout Mercado Pago/Stripe em 1–12x ou pagamento parcial, webhooks assinados, recuperação de senha por SMTP.
- Interface em português, inglês e espanhol.

Planos: Livre (20 notas/mês, grátis), Essencial (300/mês, R$ 348/ano), Profissional (2.000/mês, R$ 948/ano), Escritório (10.000/mês, R$ 2.148/ano).

## Stack

Vue 3 + Vite + TypeScript, Hono no Node 24, `node:sqlite`, `fast-xml-parser`, IBM Plex Sans. Um processo serve a API e o cliente compilado.

## Rodar

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Desenvolvimento: `npm run dev` (Vite na 5173, com proxy de `/api` para 8787 — rode `npm start` junto).

## Configurar

Copie `.env.example` para `.env` (ou defina as variáveis na plataforma). Tudo só por ambiente: `PORT`, `APP_URL`, `KEVLO_DB`, `SMTP_*` para recuperação de senha, `STRIPE_*` e `MERCADO_PAGO_*` para checkout e webhooks assinados. Sem provedor, o checkout devolve erro claro de não configurado — sem modo demo. Sem SMTP, a recuperação também falha claro.

## Deploy

Docker: `docker compose up --build` (dados no volume `kevlo-data`). Qualquer host Node 24 serve: `npm ci && npm run build && npm start` atrás de HTTPS, com as variáveis acima e disco persistente para o `KEVLO_DB`.

## Verificar

```bash
npm run check
npm test
npm run test:e2e
npm run screenshots
npm run fixtures
```

As fixtures em `test/fixtures/` são XMLs de NF-e fictícios, estruturalmente reais, com chave correta e rótulo de fictício dentro do arquivo.

## Licença

MIT. Veja [LICENSE](LICENSE). English: [README.md](README.md) · Español: [README.es.md](README.es.md)
