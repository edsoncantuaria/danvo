# Security

Report vulnerabilities privately to the repository owner. XML uploads are parsed with entity processing disabled and DOCTYPE/ENTITY declarations refused; uploads are size-limited and scoped to the owning account. Webhooks require valid provider signatures, and the outgoing `nfe.imported` event is signed with HMAC-SHA256 over `timestamp.body`. The session cookie is `HttpOnly`, `SameSite=Lax` and `Secure` whenever the request arrives over https (directly or through `X-Forwarded-Proto`). Secrets live only in environment variables.
