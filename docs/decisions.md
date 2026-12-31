# Decisions

| Decision | Why |
| --- | --- |
| Vue 3 + Vite + TypeScript, Hono on Node, `node:sqlite` | One process, no external database to operate. |
| `fast-xml-parser` with entity processing off; DOCTYPE/ENTITY refused before parsing | XXE. |
| Check digit (mod 11) verified on import; duplicates per company by key | A wrong key never becomes a row. |
| Events (cancellation, correction letter) may arrive before or after the invoice | A pending cancellation marks the invoice when it is imported later. |
| Archive is a soft delete (`deleted_at`); importing an archived key restores it | Delete with undo, and a re-import never hits "duplicate" on something the user cannot see. |
| Plans limit invoices imported per month and count archived ones | Archiving must not be a way around the limit. |
| Server split into `session`, `auth`, `billing`, `app`, `webhook` | `app.ts` had passed 500 lines with auth, billing and notes in one file. |
| Optional signed `nfe.imported` webhook (`DANVO_WEBHOOK_*`) | Lets a billing or accounting app react to an import without Danvo knowing about it. |
| Session cookie `Secure` when the request is https or `X-Forwarded-Proto: https` | Works behind a tunnel or proxy without a flag to remember. |
| Icons only from MingCute outline through `unplugin-icons` | One icon set, inlined at build time, no runtime library. |
| Test-payment notice driven by booleans from `/api/billing` (`sk_test_`/`pk_test_`, `TEST-`) | The browser never sees a credential. |
| Cancelling ends the order and, for a paid plan, returns to the previous paid plan or Livre; no automatic refund | There is no recurring charge to stop, and refunds happen at the provider. |
| A payment confirmed after cancelling a not-fully-paid order reactivates it | Money received must not be left without the service. |
| Receipt is a text file built in the browser from the recorded subscription | Localized, no new table, explicitly not a fiscal document. |
| App state in `src/store.ts` instead of props drilled through `App.vue` | `App.vue` was 584 lines of state and markup. |

## Identity (2026-12-31)

- Name: Kevlo was rejected (domain taken, sounds like Kevlar/Kevo, close to Texlo); Danvo comes from DANFE and was approved.
- Petrol blue `#0B5563` over cold paper `#F4F6F6`, ink `#142126`, radius 3-4px. Cancelled uses ink with strikethrough instead of red.
- EB Garamond for titles, Figtree for text, Space Mono for the access key and values.
- Signature: the nine blocks of the access key enter in sequence (140ms apart) and the checked digit appears by opacity. Only `transform` and `opacity`; `prefers-reduced-motion` shows the final state.
- Navigation: light top bar (Invoices, Report, Company), plans and account in the avatar menu, drawer on mobile, no bottom bar.
- Interface defaults to English; Portuguese and Spanish are a choice kept in the browser.
