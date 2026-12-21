import { Hono } from "hono";
import { getCookie, deleteCookie } from "hono/cookie";
import { randomBytes } from "node:crypto";
import { all, nowIso, one, run } from "./db.js";
import type { CompanyRow, UserRow } from "./db.js";
import { sendResetEmail, smtpConfigured } from "./providers.js";
import { isValidCnpj, PLANS } from "../shared/core.js";
import { checkPassword, currentUser, hashPassword, publicUser, rateLimit, startSession, tokenHash } from "./session.js";

export const auth = new Hono();

auth.get("/api/health", (c) => c.json({ ok: true, app: "danvo" }));
auth.get("/api/plans", (c) => c.json({ plans: PLANS, smtp: smtpConfigured() }));

auth.post("/api/auth/register", async (c) => {
  if (!rateLimit(`reg:${c.req.header("x-forwarded-for") ?? "local"}`, 20)) return c.json({ error: "rate-limit" }, 429);
  const body = await c.req.json<{ name?: string; email?: string; password?: string }>().catch((): { name?: string; email?: string; password?: string } => ({}));
  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) {
    return c.json({ error: "invalid-input" }, 400);
  }
  if (one("SELECT id FROM users WHERE email = ?", email)) return c.json({ error: "email-taken" }, 409);
  const id = run("INSERT INTO users (name, email, pass_hash, created_at) VALUES (?, ?, ?, ?)",
    name, email, hashPassword(password), nowIso());
  startSession(c as never, id);
  return c.json({ user: publicUser(one<UserRow>("SELECT * FROM users WHERE id = ?", id) as UserRow) }, 201);
});

auth.post("/api/auth/login", async (c) => {
  if (!rateLimit(`login:${c.req.header("x-forwarded-for") ?? "local"}`, 30)) return c.json({ error: "rate-limit" }, 429);
  const body = await c.req.json<{ email?: string; password?: string }>().catch((): { email?: string; password?: string } => ({}));
  const user = one<UserRow>("SELECT * FROM users WHERE email = ?", (body.email ?? "").trim().toLowerCase());
  if (!user || !checkPassword(body.password ?? "", user.pass_hash)) return c.json({ error: "bad-credentials" }, 401);
  startSession(c as never, user.id);
  return c.json({ user: publicUser(user) });
});

auth.post("/api/auth/logout", (c) => {
  const cookie = getCookie(c, "danvo_session");
  if (cookie) run("DELETE FROM sessions WHERE token_hash = ?", tokenHash(cookie));
  deleteCookie(c, "danvo_session", { path: "/" });
  return c.json({ ok: true });
});

auth.get("/api/me", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ user: null, companies: [] });
  const companies = all<CompanyRow>("SELECT * FROM companies WHERE owner_id = ? ORDER BY id", user.id)
    .map((co) => ({ id: co.id, name: co.name, cnpj: co.cnpj, hasLogo: Boolean(co.logo) }));
  return c.json({ user: publicUser(user), companies });
});

auth.post("/api/auth/forgot", async (c) => {
  if (!rateLimit(`forgot:${c.req.header("x-forwarded-for") ?? "local"}`, 10)) return c.json({ error: "rate-limit" }, 429);
  const body = await c.req.json<{ email?: string }>().catch((): { email?: string } => ({}));
  const email = (body.email ?? "").trim().toLowerCase();
  if (!smtpConfigured()) return c.json({ error: "smtp-not-configured" }, 503);
  const user = one<UserRow>("SELECT * FROM users WHERE email = ?", email);
  if (user) {
    const token = randomBytes(32).toString("hex");
    run("INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
      tokenHash(token), user.id, Date.now() + 3600_000);
    const appUrl = process.env.APP_URL ?? "http://localhost:8787";
    await sendResetEmail(email, `${appUrl}/?reset=${token}`);
  }
  return c.json({ ok: true });
});

auth.post("/api/auth/reset", async (c) => {
  const body = await c.req.json<{ token?: string; password?: string }>().catch((): { token?: string; password?: string } => ({}));
  if (!body.token || (body.password ?? "").length < 8) return c.json({ error: "invalid-input" }, 400);
  const row = one<{ user_id: number }>(
    "SELECT user_id FROM reset_tokens WHERE token_hash = ? AND used = 0 AND expires_at > ?",
    tokenHash(body.token), Date.now());
  if (!row) return c.json({ error: "token-invalid" }, 400);
  run("UPDATE users SET pass_hash = ? WHERE id = ?", hashPassword(body.password as string), row.user_id);
  run("UPDATE reset_tokens SET used = 1 WHERE token_hash = ?", tokenHash(body.token));
  run("DELETE FROM sessions WHERE user_id = ?", row.user_id);
  return c.json({ ok: true });
});

function logoMime(bytes: Uint8Array): string | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

auth.post("/api/companies", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "invalid-input" }, 400);
  const name = String(form.get("name") ?? "").trim();
  const cnpj = String(form.get("cnpj") ?? "").replace(/\D/g, "");
  if (name.length < 2 || (cnpj && !isValidCnpj(cnpj))) return c.json({ error: "invalid-input" }, 400);
  let logo: Uint8Array | null = null;
  let mime: string | null = null;
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return c.json({ error: "logo-too-large" }, 400);
    logo = new Uint8Array(await file.arrayBuffer());
    mime = logoMime(logo);
    if (!mime) return c.json({ error: "logo-invalid" }, 400);
  }
  const id = run("INSERT INTO companies (owner_id, name, cnpj, logo_mime, logo, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    user.id, name, cnpj, mime, logo, nowIso());
  return c.json({ company: { id, name, cnpj, hasLogo: Boolean(logo) } }, 201);
});

auth.put("/api/companies/:id", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!company) return c.json({ error: "not-found" }, 404);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "invalid-input" }, 400);
  const name = String(form.get("name") ?? company.name).trim();
  const cnpj = String(form.get("cnpj") ?? company.cnpj).replace(/\D/g, "");
  if (name.length < 2 || (cnpj && !isValidCnpj(cnpj))) return c.json({ error: "invalid-input" }, 400);
  let { logo, logo_mime: mime } = company;
  if (String(form.get("removeLogo") ?? "") === "1") { logo = null; mime = null; }
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return c.json({ error: "logo-too-large" }, 400);
    logo = new Uint8Array(await file.arrayBuffer());
    mime = logoMime(logo);
    if (!mime) return c.json({ error: "logo-invalid" }, 400);
  }
  run("UPDATE companies SET name = ?, cnpj = ?, logo = ?, logo_mime = ? WHERE id = ?", name, cnpj, logo, mime, company.id);
  return c.json({ company: { id: company.id, name, cnpj, hasLogo: Boolean(logo) } });
});

auth.get("/api/companies/:id/logo", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!company?.logo || !company.logo_mime) return c.json({ error: "not-found" }, 404);
  return new Response(Buffer.from(company.logo), { headers: { "Content-Type": company.logo_mime, "Cache-Control": "private, max-age=60" } });
});

