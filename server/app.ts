import { Hono } from "hono";
import { all, nowIso, one, run } from "./db.js";
import type { CompanyRow, EventRow, NoteRow, UserRow } from "./db.js";
import { detectKind, NfeError, parseEvent, parseNote } from "./nfe.js";
import { csvCell, planById } from "../shared/core.js";
import type { NoteData } from "../shared/core.js";
import { notifyNoteImported } from "./webhook.js";
import { auth } from "./auth.js";
import { billing } from "./billing.js";
import { currentUser, rateLimit } from "./session.js";

export const app = new Hono();
app.route("/", auth);
app.route("/", billing);

export function ownedCompany(user: UserRow, id: number): CompanyRow | undefined {
  return one<CompanyRow>("SELECT * FROM companies WHERE id = ? AND owner_id = ?", id, user.id);
}


interface ImportResult { filename: string; ok: boolean; error?: string; noteId?: number; status?: string; kind?: string; restored?: boolean }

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
      if (existing?.deleted_at) {
        run("UPDATE notes SET deleted_at = NULL WHERE id = ?", existing.id);
        results.push({ ...base, ok: true, kind, noteId: existing.id, status: existing.status, restored: true });
        continue;
      }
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
      notifyNoteImported({ noteId: id, companyId: company.id, chave: data.chave, numero: data.numero, status, totalCents: data.totals.totalCents });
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
    emit: (c.req.query("emit") ?? "").replace(/\D/g, ""),
  };
}
function filteredNotes(companyId: number, f: ReturnType<typeof noteFilters>): NoteRow[] {
  const rows = all<NoteRow>("SELECT * FROM notes WHERE company_id = ? AND deleted_at IS NULL", companyId);
  const out = rows.filter((r) => {
    if (f.status && r.status !== f.status) return false;
    if (f.emit && r.emit_doc !== f.emit) return false;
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
  const emitters = all<{ doc: string; name: string; count: number }>(
    `SELECT emit_doc AS doc, MAX(emit_name) AS name, COUNT(*) AS count FROM notes
     WHERE company_id = ? AND deleted_at IS NULL GROUP BY emit_doc ORDER BY name`, company.id);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const used = one<{ n: number }>("SELECT COUNT(*) AS n FROM notes WHERE owner_id = ? AND created_at >= ?",
    user.id, monthStart.toISOString())?.n ?? 0;
  return c.json({
    notes: rows.map(noteSummary), emitters,
    totals: { count: rows.length, totalCents: rows.reduce((s, r) => s + r.total_cents, 0) },
    usage: { used, limit: planById(user.plan).notesPerMonth, plan: user.plan },
  });
});

function ownedNote(user: UserRow, id: number, includeDeleted = false): NoteRow | undefined {
  return one<NoteRow>(
    `SELECT * FROM notes WHERE id = ? AND owner_id = ?${includeDeleted ? "" : " AND deleted_at IS NULL"}`, id, user.id);
}

app.get("/api/notes/:id", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = ownedNote(user, Number(c.req.param("id")));
  if (!row) return c.json({ error: "not-found" }, 404);
  const events = all<EventRow>("SELECT * FROM note_events WHERE note_id = ? ORDER BY at", row.id)
    .map((e) => ({ id: e.id, type: e.type, typeName: e.type_name, protocol: e.protocol, at: e.at, reason: e.reason, correction: e.correction }));
  return c.json({ note: { ...noteSummary(row), data: JSON.parse(row.data_json) as NoteData }, events });
});

app.get("/api/notes/:id/xml", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = ownedNote(user, Number(c.req.param("id")));
  if (!row) return c.json({ error: "not-found" }, 404);
  return new Response(row.xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Content-Disposition": `attachment; filename="${row.chave}.xml"` },
  });
});

/** Arquivar é reversível: a nota sai das listas e do relatório, o XML continua guardado. */
app.delete("/api/notes/:id", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = ownedNote(user, Number(c.req.param("id")));
  if (!row) return c.json({ error: "not-found" }, 404);
  run("UPDATE notes SET deleted_at = ? WHERE id = ?", nowIso(), row.id);
  return c.json({ ok: true });
});

app.post("/api/notes/:id/restore", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  const row = ownedNote(user, Number(c.req.param("id")), true);
  if (!row) return c.json({ error: "not-found" }, 404);
  run("UPDATE notes SET deleted_at = NULL WHERE id = ?", row.id);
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
  const byEmitter = new Map<string, { doc: string; name: string; count: number; totalCents: number; icmsCents: number }>();
  for (const r of rows) {
    const d = JSON.parse(r.data_json) as NoteData;
    taxes.icmsCents += d.totals.icmsCents; taxes.ipiCents += d.totals.ipiCents;
    taxes.pisCents += d.totals.pisCents; taxes.cofinsCents += d.totals.cofinsCents;
    taxes.freightCents += d.totals.freightCents; taxes.discountCents += d.totals.discountCents;
    taxes.totalCents += r.total_cents;
    const s = byStatus.get(r.status) ?? { status: r.status, count: 0, totalCents: 0 };
    s.count += 1; s.totalCents += r.total_cents; byStatus.set(r.status, s);
    const em = byEmitter.get(r.emit_doc) ?? { doc: r.emit_doc, name: r.emit_name, count: 0, totalCents: 0, icmsCents: 0 };
    em.count += 1; em.totalCents += r.total_cents; em.icmsCents += d.totals.icmsCents; byEmitter.set(r.emit_doc, em);
    for (const item of d.items) {
      const cf = byCfop.get(item.cfop) ?? { cfop: item.cfop, items: 0, totalCents: 0, icmsCents: 0 };
      cf.items += 1; cf.totalCents += item.totalCents; cf.icmsCents += item.icmsCents; byCfop.set(item.cfop, cf);
    }
  }
  return c.json({
    count: rows.length, taxes,
    byStatus: [...byStatus.values()],
    byCfop: [...byCfop.values()].sort((a, b) => b.totalCents - a.totalCents),
    byEmitter: [...byEmitter.values()].sort((a, b) => b.totalCents - a.totalCents),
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
    const payload = kind === "backup"
      ? rows.map((r) => ({ ...noteSummary(r), xml: r.xml }))
      : kind === "items"
      ? rows.flatMap((r) => (JSON.parse(r.data_json) as NoteData).items.map((i) => ({ chave: r.chave, numero: r.numero, ...i })))
      : rows.map((r) => ({ ...noteSummary(r), data: JSON.parse(r.data_json) as NoteData }));
    return new Response(JSON.stringify(payload, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="danvo-${kind}.json"` },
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
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="danvo-${kind}.csv"` },
  });
});

