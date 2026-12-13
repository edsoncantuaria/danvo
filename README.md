# Kevlo

I drop the NF-e XML in and read the whole invoice as a fiscal sheet: issuer, recipient, dense items with NCM/CFOP, tax per item and per total, installments, transport, protocol stamp and the access-key barcode. I import one file or the whole month, search, filter by status and period, total taxes by CFOP and export CSV/JSON for my accountant.

![Kevlo landing](docs/assets/landing-1440.png)
![Fiscal sheet](docs/assets/folha-1440.png)
![Period report](docs/assets/relatorio-1440.png)
![Mobile sheet](docs/assets/folha-390.png)

## What it does

- Batch import of `nfeProc`, bare `NFe` and `procEventoNFe` (cancellation, correction letter), with per-file errors, duplicate detection by access key and XXE refusal.
- Access key validation (44 digits, mod-11 check digit), protocol/status stamp: authorized, cancelled, denied, awaiting.
- DANFE-like sheet with Code128 barcode, print stylesheet, search, status/period filters with its own calendar, sorting and period totals.
- Tax report by period and CFOP; CSV/JSON export of invoices and items.
- Account, company with logo (own upload, preview, magic-byte check), plans with monthly invoice limits, Mercado Pago/Stripe checkout in 1–12 installments or partial payment, signed webhooks, SMTP password recovery.
- Interface in Portuguese, English and Spanish.

Plans: Livre (20 invoices/month, free), Essencial (300/month, R$ 348/year), Profissional (2,000/month, R$ 948/year), Escritório (10,000/month, R$ 2,148/year).

## Stack

Vue 3 + Vite + TypeScript, Hono on Node 24, `node:sqlite`, `fast-xml-parser`, IBM Plex Sans. One process serves the API and the built client.

## Run

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Development: `npm run dev` (Vite on 5173, proxying `/api` to 8787 — run `npm start` alongside).

## Configure

Copy `.env.example` to `.env` (or set the variables in your platform). Everything is environment-only:

| Variable | Purpose |
| --- | --- |
| `PORT`, `APP_URL`, `KEVLO_DB` | Listen port, public URL, SQLite file |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Password recovery email. Without it, recovery returns a clear error |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe checkout + signed webhook (`/api/webhooks/stripe`) |
| `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` | Mercado Pago checkout + signed webhook (`/api/webhooks/mercadopago`) |

Without a payment provider, checkout returns a clear "not configured" error — there is no demo mode.

## Deploy

Docker: `docker compose up --build` (data persists in the `kevlo-data` volume). Any Node 24 host works the same way: `npm ci && npm run build && npm start` behind HTTPS, with the environment variables above and a persistent disk for `KEVLO_DB`.

## Verify

```bash
npm run check      # vue-tsc + tsc + eslint
npm test           # Vitest: parser, key validation, API flow, webhooks
npm run test:e2e   # Playwright full flow, 390/768/1366/1440
npm run screenshots
npm run fixtures   # regenerate the fictional NF-e XML fixtures
```

Test fixtures in `test/fixtures/` are fictional, structurally real NF-e XML with correct access keys, labeled as fictional inside the files.

## License

MIT. See [LICENSE](LICENSE). Portuguese: [README.pt-BR.md](README.pt-BR.md) · Spanish: [README.es.md](README.es.md)
