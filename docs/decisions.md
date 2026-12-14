# Decisions

- Vue 3 + Vite + TypeScript on the client, Hono on Node, `node:sqlite` for storage: one process, no external database to operate.
- `fast-xml-parser` parses NF-e on the server with entity processing off; DOCTYPE/ENTITY payloads are refused before parsing (XXE).
- The access key check digit (mod 11) is verified on import; duplicates are detected per company by key.
- Cancellation and correction-letter events can arrive before or after the invoice; a pending cancellation marks the invoice when it is imported later.
- Plans limit invoices imported per calendar month per account. Checkout supports 1–12 installments and partial payment (pay part now, the rest later); the plan activates when the subscription is fully paid via signed webhook.
- Identity: violet-magenta field `#3D1454` on the landing as a desk where fiscal sheets stack; the sheet (DANFE) carries the access-key barcode band and a rotated protocol stamp (authorized violet, cancelled magenta, awaiting dark amber, always icon+label); dense neutral app `#ECE9EF` with violet topbar and pink `#FF7A9E` contained in action/focus. Lexend is the single type family.
