# Danvo

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md)

Brazilian NF-e XML files opened as a checked fiscal sheet. Import the month's XML batch and every invoice shows its 44-digit access key decoded field by field (state, year/month, issuer CNPJ, model, series, number, emission type, code, check digit), with the mod-11 check digit verified, the barcode, items with NCM/CFOP, taxes, installments, transport and events. Search, filters, a tax report by issuer, status and CFOP, and CSV/JSON export for the accountant.

![Danvo landing](docs/assets/landing-inicial-1440.png)
![Invoice list](docs/assets/sistema-1440.png)
![Fiscal sheet](docs/assets/folha-1440.png)
![Period report](docs/assets/relatorio-1440.png)
![Mobile sheet](docs/assets/folha-390.png)

## What it does

- Batch import (up to 50 files of 5 MB) of `nfeProc`, bare `NFe` and `procEventoNFe` (cancellation, correction letter). A bad file comes back with the reason and the rest of the batch still goes in. Duplicates by access key are flagged; XXE payloads are refused.
- Access key check digit (mod 11) on import and in the sheet. A cancellation that arrives before its invoice is linked when the invoice is imported.
- List with search, filters (status, issuer, period) shown as removable chips, invoice sheet in a drawer with previous/next, original XML download and print stylesheet.
- Archive an invoice with undo. Importing an archived invoice again restores it.
- Tax report for the current filter (ICMS, IPI, PIS, COFINS, freight, discount) by issuer, status and CFOP.
- Export of invoices or items (CSV/JSON) and a JSON backup with the original XML.
- Account, company (CNPJ validated, logo upload), plans with a monthly invoice limit, Mercado Pago/Stripe checkout in 1-12 installments or partial payment, signed webhooks, SMTP password recovery.
- Plans screen: change plan, pay the remainder, download a receipt and cancel an order.
- With a test credential (`sk_test_`/`pk_test_` or `TEST-`), a notice explains how to simulate the payment before the checkout opens. The server sends only a boolean.
- Interface in English (default), Portuguese and Spanish, API errors included.

Issuers shown in filters and in the report are derived from the imported XML files. They carry no image, so only the company (the account's own) has a logo.

## Stack

Vue 3 + Vite + TypeScript, Hono on Node 24, `node:sqlite`, `fast-xml-parser`, `unplugin-icons` (MingCute), EB Garamond, Figtree and Space Mono embedded (no CDN). One process serves the API and the built client.

## Run

```bash
npm ci
npm run build
npm start          # http://localhost:8787
```

Development: `npm run dev` (Vite on 5173, proxying `/api` to 8787; run `npm start` alongside).

## Configure

Copy `.env.example` to `.env` (or set the variables in the platform). Everything is environment-only:

| Variable | Purpose |
| --- | --- |
| `PORT`, `APP_URL`, `DANVO_DB` | Listen port, public URL, SQLite file |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Password recovery email. Without it, recovery returns a clear error |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe checkout and signed webhook (`/api/webhooks/stripe`) |
| `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` | Mercado Pago checkout and signed webhook (`/api/webhooks/mercadopago`) |
| `DANVO_WEBHOOK_URL`, `DANVO_WEBHOOK_SECRET` | Optional signed `nfe.imported` event for billing or accounting integrations |

Without a payment provider, checkout returns a clear "not configured" error; there is no demo mode and no seeded account.

### Outgoing event

When both `DANVO_WEBHOOK_*` variables are set, each imported invoice sends a POST with the JSON envelope `{ id, type: "nfe.imported", version: 1, createdAt, data }` and the headers `Danvo-Event-Id` (idempotency key), `Danvo-Timestamp` and `Danvo-Signature: v1=<hex>`, where the signature is HMAC-SHA256 of `timestamp.body` with the shared secret. Delivery retries three times and never blocks the import.

## Deploy

Docker: `docker compose up --build` (data persists in the `danvo-data` volume). Any Node 24 host works the same way: `npm ci && npm run build && npm start` behind HTTPS, with the variables above and a persistent disk for `DANVO_DB`. The session cookie is `Secure` when the request arrives over https or `X-Forwarded-Proto: https`.

## Verify

```bash
npm run check      # vue-tsc + tsc + eslint
npm test           # Vitest: parser, key and CNPJ validation, API flow, isolation, webhooks
npm run test:e2e   # Playwright: full journey, languages, reduced motion, 390px
npm run screenshots
npm run fixtures   # regenerate the fictional NF-e XML fixtures
```
