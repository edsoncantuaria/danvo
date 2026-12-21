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
| Icons only from `lucide-vue-next`; morphicons removed | State-change morphs are not needed here and icons must come from a package. |
| App state in `src/store.ts` instead of props drilled through `App.vue` | `App.vue` was 584 lines of state and markup. |

## Identity (2026-12-21)

- Name: Kevlo was rejected (domain taken, sounds like Kevlar/Kevo, close to Texlo); Danvo comes from DANFE and was approved.
- Wine `#5E1B31` on deep wine `#2A0C17` only in the landing field, actions, focus and selection; the app is neutral stone `#E7E6E4` with white surfaces. Cancelled uses ink with strikethrough instead of red so the brand color never reads as an error.
- Schibsted Grotesk (weight up to 600) for UI and JetBrains Mono for keys, numbers and codes.
- Signature: one highlight slides between the nine fields of the access key and turns into the reading below it, ending on the check digit. Under `prefers-reduced-motion` the key shows already checked.
- Navigation: light rail collapsible to icons (own tooltip, `aria-label`, persisted state), bottom bar and a top strip with language and sign-out on mobile. No counters in any menu.
- Motion reference: designspells.com #350 (highlight that moves and becomes the next element), translated to `transform` on a single element.
