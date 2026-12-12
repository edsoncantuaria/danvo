import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { all, nowIso, one, run } from "./db.js";
import type { CompanyRow, EventRow, NoteRow, SubscriptionRow, UserRow } from "./db.js";
import { detectKind, NfeError, parseEvent, parseNote } from "./nfe.js";
import {
  createMercadoPagoCheckout, createStripeCheckout, fetchMercadoPagoPayment,
  sendResetEmail, smtpConfigured, verifyMercadoPagoSignature, verifyStripeSignature,
} from "./providers.js";
import { csvCell, planById, PLANS } from "../shared/core.js";
import type { NoteData } from "../shared/core.js";

export const app = new Hono();

const hits = new Map<string, { n: number; until: number }>();
function rateLimit(key: string, max: number): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.until < now) { hits.set(key, { n: 1, until: now + 60_000 }); return true; }
  cur.n += 1;
  return cur.n <= max;
}

function hashPassword(pass: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pass, salt, 64).toString("hex")}`;
}
function checkPassword(pass: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const calc = scryptSync(pass, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return calc.length === expected.length && timingSafeEqual(calc, expected);
}
const tokenHash = (t: string): string => createHash("sha256").update(t).digest("hex");

function currentUser(c: { req: { header: (n: string) => string | undefined } }): UserRow | undefined {
  const cookie = getCookie(c as never, "kevlo_session");
  if (!cookie) return undefined;
  return one<UserRow>(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
    tokenHash(cookie), Date.now(),
  );
}
function startSession(c: never, userId: number): void {
  const token = randomBytes(32).toString("hex");
  run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    tokenHash(token), userId, Date.now() + 30 * 24 * 3600_000);
  setCookie(c, "kevlo_session", token, { httpOnly: true, path: "/", maxAge: 30 * 24 * 3600, sameSite: "Lax" });
}
const publicUser = (u: UserRow) => ({ id: u.id, name: u.name, email: u.email, plan: u.plan });

app.get("/api/health", (c) => c.json({ ok: true, app: "kevlo" }));
app.get("/api/plans", (c) => c.json({ plans: PLANS, smtp: smtpConfigured() }));

app.post("/api/auth/register", async (c) => {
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

app.post("/api/auth/login", async (c) => {
  if (!rateLimit(`login:${c.req.header("x-forwarded-for") ?? "local"}`, 30)) return c.json({ error: "rate-limit" }, 429);
  const body = await c.req.json<{ email?: string; password?: string }>().catch((): { email?: string; password?: string } => ({}));
  const user = one<UserRow>("SELECT * FROM users WHERE email = ?", (body.email ?? "").trim().toLowerCase());
  if (!user || !checkPassword(body.password ?? "", user.pass_hash)) return c.json({ error: "bad-credentials" }, 401);
  startSession(c as never, user.id);
  return c.json({ user: publicUser(user) });
});

app.post("/api/auth/logout", (c) => {
  const cookie = getCookie(c, "kevlo_session");
  if (cookie) run("DELETE FROM sessions WHERE token_hash = ?", tokenHash(cookie));
  deleteCookie(c, "kevlo_session", { path: "/" });
  return c.json({ ok: true });
});

app.get("/api/me", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ user: null, companies: [] });
  const companies = all<CompanyRow>("SELECT * FROM companies WHERE owner_id = ? ORDER BY id", user.id)
    .map((co) => ({ id: co.id, name: co.name, cnpj: co.cnpj, hasLogo: Boolean(co.logo) }));
  return c.json({ user: publicUser(user), companies });
});

app.post("/api/auth/forgot", async (c) => {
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

app.post("/api/auth/reset", async (c) => {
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

app.post("/api/companies", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "invalid-input" }, 400);
  const name = String(form.get("name") ?? "").trim();
  const cnpj = String(form.get("cnpj") ?? "").replace(/\D/g, "");
  if (name.length < 2) return c.json({ error: "invalid-input" }, 400);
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

app.put("/api/companies/:id", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!company) return c.json({ error: "not-found" }, 404);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "invalid-input" }, 400);
  const name = String(form.get("name") ?? company.name).trim();
  const cnpj = String(form.get("cnpj") ?? company.cnpj).replace(/\D/g, "");
  if (name.length < 2) return c.json({ error: "invalid-input" }, 400);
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

app.get("/api/companies/:id/logo", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!company?.logo || !company.logo_mime) return c.json({ error: "not-found" }, 404);
  return new Response(Buffer.from(company.logo), { headers: { "Content-Type": company.logo_mime, "Cache-Control": "private, max-age=60" } });
});

function ownedCompany(user: UserRow, id: number): CompanyRow | undefined {
  return one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", id, user.id);
}

interface ImportResult { filename: string; ok: boolean; error?: string; noteId?: number; status?: string; kind?: string }

app.post("/api/companies/:id/import", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  if (!rateLimit(`import:${user.id}`, 60)) return c.json({ error: "rate-limit" }, 429);
  const company = ownedCompany(user, Number(c.req.param("id")));
  if (!company) return c.json({ error: "not-found" }, 404);
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "invalid-input" }, 400);
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0 || files.length > 50) return c.json({ error: "files-count" }, 400);
  const plan = planById(user.plan);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  let usedThisMonth = one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM notes WHERE owner_id = ? AND created_at >= ?", user.id, monthStart.toISOString())?.n ?? 0;
  const results: ImportResult[] = [];
  for (const file of files) {
    const base: ImportResult = { filename: file.name, ok: false };
    try {
      if (file.size > 5_000_000) throw new NfeError("xml-too-large");
      const xml = await file.text();
      const kind = detectKind(xml);
      if (kind === "event") {
        const ev = parseEvent(xml);
        const note = one<NoteRow>("SELECT * FROM notes WHERE company_id = ? AND chave = ?", company.id, ev.chave);
        const dupEv = one("SELECT id FROM note_events WHERE company_id = ? AND chave = ? AND type = ? AND protocol = ?",
          company.id, ev.chave, ev.type, ev.protocol);
        if (dupEv && ev.protocol) { results.push({ ...base, error: "duplicate-event", kind }); continue; }
        run(`INSERT INTO note_events (note_id, company_id, chave, type, type_name, protocol, at, reason, correction, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          note?.id ?? null, company.id, ev.chave, ev.type, ev.typeName, ev.protocol, ev.at, ev.reason, ev.correction, nowIso());
        if (note && (ev.type === "110111" || ev.type === "110112")) {
          run("UPDATE notes SET status = 'cancelada' WHERE id = ?", note.id);
        }
        results.push({ ...base, ok: true, kind, noteId: note?.id, status: ev.typeName });
        continue;
      }
      const data = parseNote(xml);
      if (!data.chaveValid) throw new NfeError("chave-dv");
      const existing = one<NoteRow>("SELECT * FROM notes WHERE company_id = ? AND chave = ?", company.id, data.chave);
      if (existing) { results.push({ ...base, error: "duplicate", kind, noteId: existing.id, status: existing.status }); continue; }
      if (usedThisMonth >= plan.notesPerMonth) throw new NfeError("plan-limit");
      const pendingCancel = one<EventRow>(
        "SELECT * FROM note_events WHERE company_id = ? AND chave = ? AND type IN ('110111','110112')", company.id, data.chave);
      const status = pendingCancel ? "cancelada" : data.status;
      const id = run(`INSERT INTO notes (company_id, owner_id, chave, numero, serie, issued_at, status, emit_name, emit_doc,
        dest_name, dest_doc, total_cents, data_json, xml, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        company.id, user.id, data.chave, data.numero, data.serie, data.issuedAt, status,
        data.emit.name, data.emit.doc, data.dest.name, data.dest.doc, data.totals.totalCents,
        JSON.stringify({ ...data, status }), xml, nowIso());
      run("UPDATE note_events SET note_id = ? WHERE company_id = ? AND chave = ? AND note_id IS NULL", id, company.id, data.chave);
      usedThisMonth += 1;
      results.push({ ...base, ok: true, kind, noteId: id, status });
    } catch (err) {
      results.push({ ...base, error: err instanceof NfeError ? err.message : "xml-invalid" });
    }
  }
  return c.json({ results });
});

function noteFilters(c: { req: { query: (n: string) => string | undefined } }) {
  return {
    q: (c.req.query("q") ?? "").trim().toLowerCase(),
    status: c.req.query("status") ?? "",
    from: c.req.query("from") ?? "",
    to: c.req.query("to") ?? "",
    sort: c.req.query("sort") ?? "recent",
  };
}
function filteredNotes(companyId: number, f: ReturnType<typeof noteFilters>): NoteRow[] {
  const rows = all<NoteRow>("SELECT * FROM notes WHERE company_id = ?", companyId);
  const out = rows.filter((r) => {
    if (f.status && r.status !== f.status) return false;
    const day = r.issued_at.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (f.q) {
      const hay = `${r.numero} ${r.chave} ${r.emit_name} ${r.dest_name} ${r.emit_doc} ${r.dest_doc}`.toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    return true;
  });
  const by: Record<string, (a: NoteRow, b: NoteRow) => number> = {
    recent: (a, b) => b.issued_at.localeCompare(a.issued_at),
    oldest: (a, b) => a.issued_at.localeCompare(b.issued_at),
    valueDesc: (a, b) => b.total_cents - a.total_cents,
    valueAsc: (a, b) => a.total_cents - b.total_cents,
    number: (a, b) => Number(b.numero) - Number(a.numero),
  };
  return out.sort(by[f.sort] ?? by["recent"]);
}
const noteSummary = (r: NoteRow) => ({
  id: r.id, chave: r.chave, numero: r.numero, serie: r.serie, issuedAt: r.issued_at,
  status: r.status, emitName: r.emit_name, emitDoc: r.emit_doc, destName: r.dest_name,
  destDoc: r.dest_doc, totalCents: r.total_cents,
});

app.get("/api/companies/:id/notes", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = ownedCompany(user, Number(c.req.param("id")));
  if (!company) return c.json({ error: "not-found" }, 404);
  const rows = filteredNotes(company.id, noteFilters(c));
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const used = one<{ n: number }>("SELECT COUNT(*) AS n FROM notes WHERE owner_id = ? AND created_at >= ?",
    user.id, monthStart.toISOString())?.n ?? 0;
  return c.json({
    notes: rows.map(noteSummary),
    totals: { count: rows.length, totalCents: rows.reduce((s, r) => s + r.total_cents, 0) },
    usage: { used, limit: planById(user.plan).notesPerMonth, plan: user.plan },
  });
});

app.get("/api/notes/:id", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = one<NoteRow>("SELECT * FROM notes WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!row) return c.json({ error: "not-found" }, 404);
  const events = all<EventRow>("SELECT * FROM note_events WHERE note_id = ? ORDER BY at", row.id)
    .map((e) => ({ id: e.id, type: e.type, typeName: e.type_name, protocol: e.protocol, at: e.at, reason: e.reason, correction: e.correction }));
  return c.json({ note: { ...noteSummary(row), data: JSON.parse(row.data_json) as NoteData }, events });
});

app.delete("/api/notes/:id", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = one<NoteRow>("SELECT * FROM notes WHERE id = ? AND owner_id = ?", Number(c.req.param("id")), user.id);
  if (!row) return c.json({ error: "not-found" }, 404);
  run("DELETE FROM note_events WHERE note_id = ?", row.id);
  run("DELETE FROM notes WHERE id = ?", row.id);
  return c.json({ ok: true });
});

app.get("/api/companies/:id/report", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = ownedCompany(user, Number(c.req.param("id")));
  if (!company) return c.json({ error: "not-found" }, 404);
  const rows = filteredNotes(company.id, noteFilters(c));
  const taxes = { icmsCents: 0, ipiCents: 0, pisCents: 0, cofinsCents: 0, freightCents: 0, discountCents: 0, totalCents: 0 };
  const byStatus = new Map<string, { status: string; count: number; totalCents: number }>();
  const byCfop = new Map<string, { cfop: string; items: number; totalCents: number; icmsCents: number }>();
  for (const r of rows) {
    const d = JSON.parse(r.data_json) as NoteData;
    taxes.icmsCents += d.totals.icmsCents; taxes.ipiCents += d.totals.ipiCents;
    taxes.pisCents += d.totals.pisCents; taxes.cofinsCents += d.totals.cofinsCents;
    taxes.freightCents += d.totals.freightCents; taxes.discountCents += d.totals.discountCents;
    taxes.totalCents += r.total_cents;
    const s = byStatus.get(r.status) ?? { status: r.status, count: 0, totalCents: 0 };
    s.count += 1; s.totalCents += r.total_cents; byStatus.set(r.status, s);
    for (const item of d.items) {
      const cf = byCfop.get(item.cfop) ?? { cfop: item.cfop, items: 0, totalCents: 0, icmsCents: 0 };
      cf.items += 1; cf.totalCents += item.totalCents; cf.icmsCents += item.icmsCents; byCfop.set(item.cfop, cf);
    }
  }
  return c.json({
    count: rows.length, taxes,
    byStatus: [...byStatus.values()],
    byCfop: [...byCfop.values()].sort((a, b) => b.totalCents - a.totalCents),
  });
});

app.get("/api/companies/:id/export", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const company = ownedCompany(user, Number(c.req.param("id")));
  if (!company) return c.json({ error: "not-found" }, 404);
  const rows = filteredNotes(company.id, noteFilters(c));
  const format = c.req.query("format") ?? "csv";
  const kind = c.req.query("kind") ?? "notes";
  if (format === "json") {
    const payload = kind === "items"
      ? rows.flatMap((r) => (JSON.parse(r.data_json) as NoteData).items.map((i) => ({ chave: r.chave, numero: r.numero, ...i })))
      : rows.map((r) => ({ ...noteSummary(r), data: JSON.parse(r.data_json) as NoteData }));
    return new Response(JSON.stringify(payload, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="kevlo-${kind}.json"` },
    });
  }
  const lines: string[] = [];
  if (kind === "items") {
    lines.push("chave;numero;item;codigo;descricao;ncm;cfop;unidade;quantidade;valor_unitario;valor_total;icms;ipi;pis;cofins");
    for (const r of rows) {
      for (const i of (JSON.parse(r.data_json) as NoteData).items) {
        lines.push([r.chave, r.numero, i.n, i.code, i.description, i.ncm, i.cfop, i.unit, i.qty,
          (i.unitPriceCents / 100).toFixed(2), (i.totalCents / 100).toFixed(2), (i.icmsCents / 100).toFixed(2),
          (i.ipiCents / 100).toFixed(2), (i.pisCents / 100).toFixed(2), (i.cofinsCents / 100).toFixed(2)]
          .map(csvCell).join(";"));
      }
    }
  } else {
    lines.push("chave;numero;serie;emissao;status;emitente;doc_emitente;destinatario;doc_destinatario;valor_total");
    for (const r of rows) {
      lines.push([r.chave, r.numero, r.serie, r.issued_at, r.status, r.emit_name, r.emit_doc,
        r.dest_name, r.dest_doc, (r.total_cents / 100).toFixed(2)].map(csvCell).join(";"));
    }
  }
  return new Response(`\uFEFF${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="kevlo-${kind}.csv"` },
  });
});

app.get("/api/billing", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const subs = all<SubscriptionRow>("SELECT * FROM subscriptions WHERE user_id = ? ORDER BY id DESC", user.id)
    .map((s) => ({ id: s.id, plan: s.plan, status: s.status, provider: s.provider, installments: s.installments, totalCents: s.total_cents, paidCents: s.paid_cents, createdAt: s.created_at }));
  return c.json({
    plan: user.plan, subscriptions: subs,
    providers: { stripe: Boolean(process.env.STRIPE_SECRET_KEY), mercadopago: Boolean(process.env.MERCADO_PAGO_ACCESS_TOKEN) },
  });
});

app.post("/api/billing/checkout", async (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const body = await c.req.json<{ plan?: string; provider?: string; installments?: number; payNowCents?: number; subscriptionId?: number }>().catch((): { plan?: string; provider?: string; installments?: number; payNowCents?: number; subscriptionId?: number } => ({}));
  const installments = Math.min(12, Math.max(1, Math.floor(body.installments ?? 1)));
  const provider = body.provider === "mercadopago" ? "mercadopago" : "stripe";
  let sub: SubscriptionRow | undefined;
  let amount: number;
  if (body.subscriptionId) {
    sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ? AND user_id = ?", body.subscriptionId, user.id);
    if (!sub || sub.paid_cents >= sub.total_cents) return c.json({ error: "nothing-due" }, 400);
    amount = Math.min(body.payNowCents ?? sub.total_cents - sub.paid_cents, sub.total_cents - sub.paid_cents);
  } else {
    const plan = planById(body.plan ?? "");
    if (plan.id === "free") return c.json({ error: "invalid-plan" }, 400);
    amount = Math.min(body.payNowCents ?? plan.priceCentsYear, plan.priceCentsYear);
    if (amount < 100) return c.json({ error: "invalid-amount" }, 400);
    const id = run(`INSERT INTO subscriptions (user_id, plan, status, provider, installments, total_cents, created_at)
      VALUES (?, ?, 'pending', ?, ?, ?, ?)`, user.id, plan.id, provider, installments, plan.priceCentsYear, nowIso());
    sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", id);
  }
  if (!sub || amount < 100) return c.json({ error: "invalid-amount" }, 400);
  try {
    const input = { planName: planById(sub.plan).name, amountCents: amount, installments, email: user.email, reference: `kevlo-sub-${sub.id}-${amount}` };
    const url = provider === "stripe" ? await createStripeCheckout(input) : await createMercadoPagoCheckout(input);
    run("UPDATE subscriptions SET provider = ?, installments = ? WHERE id = ?", provider, installments, sub.id);
    return c.json({ url, subscriptionId: sub.id, amountCents: amount });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "provider-error";
    return c.json({ error: msg === "provider-not-configured" ? "provider-not-configured" : "provider-error", detail: msg }, 503);
  }
});

function applyPayment(reference: string, amountCents: number): void {
  const match = /^kevlo-sub-(\d+)-(\d+)$/.exec(reference);
  if (!match) return;
  const sub = one<SubscriptionRow>("SELECT * FROM subscriptions WHERE id = ?", Number(match[1]));
  if (!sub) return;
  const paid = Math.min(sub.total_cents, sub.paid_cents + amountCents);
  const status = paid >= sub.total_cents ? "paid" : "partial";
  run("UPDATE subscriptions SET paid_cents = ?, status = ? WHERE id = ?", paid, status, sub.id);
  if (status === "paid") run("UPDATE users SET plan = ? WHERE id = ?", sub.plan, sub.user_id);
}

app.post("/api/webhooks/stripe", async (c) => {
  const payload = await c.req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!verifyStripeSignature(payload, c.req.header("stripe-signature"), secret)) return c.json({ error: "bad-signature" }, 400);
  const event = JSON.parse(payload) as { type?: string; data?: { object?: { client_reference_id?: string; amount_total?: number } } };
  if (event.type === "checkout.session.completed" && event.data?.object?.client_reference_id) {
    applyPayment(event.data.object.client_reference_id, event.data.object.amount_total ?? 0);
  }
  return c.json({ received: true });
});

app.post("/api/webhooks/mercadopago", async (c) => {
  const body = await c.req.json<{ data?: { id?: string } }>().catch((): { data?: { id?: string } } => ({}));
  const dataId = String(body.data?.id ?? c.req.query("data.id") ?? "");
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET ?? "";
  if (!verifyMercadoPagoSignature(c.req.header("x-signature"), c.req.header("x-request-id"), dataId, secret)) {
    return c.json({ error: "bad-signature" }, 400);
  }
  const payment = await fetchMercadoPagoPayment(dataId);
  if (payment.status === "approved") applyPayment(payment.externalReference, payment.amountCents);
  return c.json({ received: true });
});
