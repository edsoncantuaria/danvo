# Decisions

- Vue 3 + Vite + TypeScript on the client, Hono on Node, `node:sqlite` for storage: one process, no external database to operate.
- `fast-xml-parser` parses NF-e on the server with entity processing off; DOCTYPE/ENTITY payloads are refused before parsing (XXE).
- The access key check digit (mod 11) is verified on import; duplicates are detected per company by key.
- Cancellation and correction-letter events can arrive before or after the invoice; a pending cancellation marks the invoice when it is imported later.
- Plans limit invoices imported per calendar month per account. Checkout supports 1–12 installments and partial payment (pay part now, the rest later); the plan activates when the subscription is fully paid via signed webhook.
- Identity: deep violet-magenta field, perforated fiscal sheet with barcode band and rotated protocol stamp; dense neutral app with violet accent. Lexend is the single type family.
