import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { app } from "../server/app";
import { signWebhook } from "../server/webhook";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf-8");
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

let cookie = "";
async function call(path: string, init: RequestInit = {}): Promise<{ status: number; body: Record<string, unknown>; headers: Headers }> {
  const res = await app.request(path, {
    ...init,
    headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) },
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0] as string;
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text) as Record<string, unknown>; } catch { body = { text }; }
  return { status: res.status, body, headers: res.headers };
}
const jsonInit = (body: unknown): RequestInit => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

describe("fluxo completo da API", () => {
  it("cadastro, empresa com logo, importação em lote, busca, relatório, exportação", async () => {
    const reg = await call("/api/auth/register", jsonInit({
      name: "Contadora Exemplo", email: "teste@danvo.example.com", password: "senha-forte-123",
    }));
    expect(reg.status).toBe(201);

    const form = new FormData();
    form.set("name", "Escritório Exemplo");
    form.set("cnpj", "11222333000181");
    form.set("logo", new File([PNG_1PX], "logo.png", { type: "image/png" }));
    const company = await call("/api/companies", { method: "POST", body: form });
    expect(company.status).toBe(201);
    const companyId = (company.body["company"] as { id: number }).id;

    const logo = await app.request(`/api/companies/${companyId}/logo`, { headers: { cookie } });
    expect(logo.status).toBe(200);
    expect(logo.headers.get("content-type")).toBe("image/png");

    const badLogo = new FormData();
    badLogo.set("name", "Outra");
    badLogo.set("logo", new File(["não é imagem"], "logo.png", { type: "image/png" }));
    const bad = await call("/api/companies", { method: "POST", body: badLogo });
    expect(bad.status).toBe(400);
    expect(bad.body["error"]).toBe("logo-invalid");

    const batch = new FormData();
    batch.append("files", new File([fixture("nfe-1042.xml")], "nfe-1042.xml", { type: "text/xml" }));
    batch.append("files", new File([fixture("nfe-87.xml")], "nfe-87.xml", { type: "text/xml" }));
    batch.append("files", new File([fixture("evento-cancelamento-87.xml")], "evento.xml", { type: "text/xml" }));
    batch.append("files", new File(["<foo/>"], "invalido.xml", { type: "text/xml" }));
    const imported = await call(`/api/companies/${companyId}/import`, { method: "POST", body: batch });
    expect(imported.status).toBe(200);
    const results = imported.body["results"] as { filename: string; ok: boolean; error?: string }[];
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.find((r) => r.filename === "invalido.xml")?.ok).toBe(false);

    const again = new FormData();
    again.append("files", new File([fixture("nfe-1042.xml")], "nfe-1042.xml", { type: "text/xml" }));
    const dup = await call(`/api/companies/${companyId}/import`, { method: "POST", body: again });
    expect((dup.body["results"] as { error?: string }[])[0]?.error).toBe("duplicate");

    const list = await call(`/api/companies/${companyId}/notes`);
    const notes = list.body["notes"] as { numero: string; status: string; id: number }[];
    expect(notes).toHaveLength(2);
    expect(notes.find((n) => n.numero === "87")?.status).toBe("cancelada");
    expect(notes.find((n) => n.numero === "1042")?.status).toBe("autorizada");

    const search = await call(`/api/companies/${companyId}/notes?q=horizonte`);
    expect((search.body["notes"] as unknown[]).length).toBe(1);
    const filtered = await call(`/api/companies/${companyId}/notes?status=cancelada&from=2026-12-01&to=2026-12-31`);
    expect((filtered.body["notes"] as unknown[]).length).toBe(1);

    const noteId = notes.find((n) => n.numero === "1042")?.id as number;
    const detail = await call(`/api/notes/${noteId}`);
    const data = (detail.body["note"] as { data: { items: unknown[]; totals: { totalCents: number } } }).data;
    expect(data.items).toHaveLength(3);
    expect(data.totals.totalCents).toBe(267580);

    const report = await call(`/api/companies/${companyId}/report`);
    expect(report.body["count"]).toBe(2);
    const byCfop = report.body["byCfop"] as { cfop: string }[];
    expect(byCfop.some((c) => c.cfop === "5102")).toBe(true);

    const csv = await app.request(`/api/companies/${companyId}/export?format=csv&kind=notes`, { headers: { cookie } });
    expect(csv.status).toBe(200);
    const csvText = await csv.text();
    expect(csvText).toContain("35261211222333000181550010000010421381204576");
    const itemsJson = await app.request(`/api/companies/${companyId}/export?format=json&kind=items`, { headers: { cookie } });
    const items = JSON.parse(await itemsJson.text()) as unknown[];
    expect(items.length).toBe(5);
  });

  it("sem SMTP a recuperação falha claro; sem provedor o checkout falha claro", async () => {
    const forgot = await call("/api/auth/forgot", jsonInit({ email: "teste@danvo.example.com" }));
    expect(forgot.status).toBe(503);
    expect(forgot.body["error"]).toBe("smtp-not-configured");

    const checkout = await call("/api/billing/checkout", jsonInit({
      plan: "profissional", provider: "stripe", installments: 3, payNowCents: 47400,
    }));
    expect(checkout.status).toBe(503);
    expect(checkout.body["error"]).toBe("provider-not-configured");

    const billing = await call("/api/billing");
    const subs = billing.body["subscriptions"] as { totalCents: number; paidCents: number }[];
    expect(subs[0]?.totalCents).toBe(94800);
    expect(subs[0]?.paidCents).toBe(0);
  });

  it("modo de teste expõe só booleanos, nunca a credencial", async () => {
    type Billing = { testMode: { stripe: boolean; mercadopago: boolean } };
    const read = async () => (await call("/api/billing")).body as unknown as Billing;
    try {
      process.env.STRIPE_SECRET_KEY = "sk_live_exemplo";
      process.env.MERCADO_PAGO_ACCESS_TOKEN = "APP_USR-exemplo";
      expect((await read()).testMode).toEqual({ stripe: false, mercadopago: false });
      process.env.STRIPE_SECRET_KEY = "sk_test_exemplo";
      process.env.MERCADO_PAGO_ACCESS_TOKEN = "TEST-exemplo";
      expect((await read()).testMode).toEqual({ stripe: true, mercadopago: true });
      expect(JSON.stringify(await read())).not.toContain("exemplo");
    } finally {
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.MERCADO_PAGO_ACCESS_TOKEN;
    }
  });

  it("cancelar encerra o pedido, é só do dono e não aceita pagar depois", async () => {
    const subs = (await call("/api/billing")).body["subscriptions"] as { id: number }[];
    const id = subs[0]?.id as number;
    const owner = cookie;
    cookie = "";
    await call("/api/auth/register", jsonInit({ name: "Conta C", email: "c@danvo.example.com", password: "senha-forte-789" }));
    expect((await call(`/api/billing/subscriptions/${id}/cancel`, { method: "POST" })).status).toBe(404);
    cookie = owner;
    const done = await call(`/api/billing/subscriptions/${id}/cancel`, { method: "POST" });
    expect(done.status).toBe(200);
    expect(done.body["plan"]).toBe("free");
    const after = (await call("/api/billing")).body["subscriptions"] as { id: number; status: string }[];
    expect(after.find((s) => s.id === id)?.status).toBe("canceled");
    const pay = await call("/api/billing/checkout", jsonInit({ subscriptionId: id, provider: "stripe" }));
    expect(pay.body["error"]).toBe("nothing-due");
    expect((await call(`/api/billing/subscriptions/${id}/cancel`, { method: "POST" })).status).toBe(404);
  });

  it("webhook com assinatura inválida é recusado e rota protegida exige sessão", async () => {
    const hook = await app.request("/api/webhooks/stripe", {
      method: "POST", headers: { "stripe-signature": "t=1,v1=deadbeef" }, body: "{}",
    });
    expect(hook.status).toBe(400);
    const anon = await app.request("/api/billing");
    expect(anon.status).toBe(401);
  });

  it("arquivar é reversível, reimportar restaura, emitente filtra, XML e backup saem completos", async () => {
    const list = await call("/api/me");
    const companyId = (list.body["companies"] as { id: number }[])[0]?.id as number;
    const notes = (await call(`/api/companies/${companyId}/notes`)).body["notes"] as { id: number; numero: string }[];
    const target = notes.find((n) => n.numero === "1042") as { id: number };

    expect((await call(`/api/notes/${target.id}`, { method: "DELETE" })).status).toBe(200);
    expect(((await call(`/api/companies/${companyId}/notes`)).body["notes"] as unknown[]).length).toBe(1);
    expect((await call(`/api/notes/${target.id}`)).status).toBe(404);
    expect((await call(`/api/notes/${target.id}/restore`, { method: "POST" })).status).toBe(200);
    expect(((await call(`/api/companies/${companyId}/notes`)).body["notes"] as unknown[]).length).toBe(2);

    await call(`/api/notes/${target.id}`, { method: "DELETE" });
    const again = new FormData();
    again.append("files", new File([fixture("nfe-1042.xml")], "nfe-1042.xml", { type: "text/xml" }));
    const re = await call(`/api/companies/${companyId}/import`, { method: "POST", body: again });
    expect((re.body["results"] as { ok: boolean; restored?: boolean }[])[0]).toMatchObject({ ok: true, restored: true });

    const after = await call(`/api/companies/${companyId}/notes`);
    const emitters = after.body["emitters"] as { doc: string; name: string; count: number }[];
    expect(emitters).toHaveLength(2);
    const horizonte = emitters.find((e) => e.name.includes("Horizonte")) as { doc: string };
    const byEmit = await call(`/api/companies/${companyId}/notes?emit=${horizonte.doc}`);
    expect((byEmit.body["notes"] as unknown[]).length).toBe(1);
    const report = await call(`/api/companies/${companyId}/report?emit=${horizonte.doc}`);
    expect(report.body["count"]).toBe(1);
    expect((report.body["byEmitter"] as unknown[]).length).toBe(1);

    const xml = await app.request(`/api/notes/${target.id}/xml`, { headers: { cookie } });
    expect(xml.headers.get("content-disposition")).toContain("35261211222333000181550010000010421381204576.xml");
    expect(await xml.text()).toContain("<infNFe");
    const backup = await app.request(`/api/companies/${companyId}/export?format=json&kind=backup`, { headers: { cookie } });
    const rows = JSON.parse(await backup.text()) as { xml: string }[];
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.xml.includes("<infNFe"))).toBe(true);
  });

  it("outra conta não enxerga nem altera as notas da primeira", async () => {
    const first = cookie;
    const meA = await call("/api/me");
    const companyId = (meA.body["companies"] as { id: number }[])[0]?.id as number;
    const noteId = ((await call(`/api/companies/${companyId}/notes`)).body["notes"] as { id: number }[])[0]?.id as number;
    cookie = "";
    const reg = await call("/api/auth/register", jsonInit({ name: "Conta B", email: "b@danvo.example.com", password: "senha-forte-456" }));
    expect(reg.status).toBe(201);
    expect((await call(`/api/companies/${companyId}/notes`)).status).toBe(404);
    expect((await call(`/api/notes/${noteId}`)).status).toBe(404);
    expect((await call(`/api/notes/${noteId}/xml`)).status).toBe(404);
    expect((await call(`/api/notes/${noteId}`, { method: "DELETE" })).status).toBe(404);
    expect((await call(`/api/companies/${companyId}/export?format=csv`)).status).toBe(404);
    cookie = first;
  });

  it("cookie de sessão sai Secure quando o acesso é https", async () => {
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-proto": "https" },
      body: JSON.stringify({ email: "teste@danvo.example.com", password: "senha-forte-123" }),
    });
    expect(res.headers.get("set-cookie")).toMatch(/Secure/i);
    const plain = await app.request("/api/auth/login", jsonInit({ email: "teste@danvo.example.com", password: "senha-forte-123" }));
    expect(plain.headers.get("set-cookie") ?? "").not.toMatch(/Secure/i);
  });

  it("cancelar um plano quitado volta ao Livre e a reentrega do aviso não o reativa", async () => {
    const created = await call("/api/billing/checkout", jsonInit({ plan: "essencial", provider: "stripe" }));
    expect(created.status).toBe(503);
    const id = ((await call("/api/billing")).body["subscriptions"] as { id: number }[])[0]?.id as number;
    process.env.STRIPE_WEBHOOK_SECRET = "segredo-exemplo";
    const notify = async () => {
      const payload = JSON.stringify({ type: "checkout.session.completed", data: { object: { client_reference_id: `danvo-sub-${id}-34800`, amount_total: 34800 } } });
      const ts = Math.floor(Date.now() / 1000);
      const sig = createHmac("sha256", "segredo-exemplo").update(`${ts}.${payload}`).digest("hex");
      return app.request("/api/webhooks/stripe", { method: "POST", headers: { "stripe-signature": `t=${ts},v1=${sig}` }, body: payload });
    };
    try {
      expect((await notify()).status).toBe(200);
      expect((await call("/api/billing")).body["plan"]).toBe("essencial");
      expect((await call(`/api/billing/subscriptions/${id}/cancel`, { method: "POST" })).body["plan"]).toBe("free");
      expect((await notify()).status).toBe(200);
      expect((await call("/api/billing")).body["plan"]).toBe("free");
    } finally {
      delete process.env.STRIPE_WEBHOOK_SECRET;
    }
  });

  it("assinatura do webhook de saída é HMAC-SHA256 de timestamp.corpo", () => {
    const sig = signWebhook("segredo", "1700000000", "{\"a\":1}");
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
    expect(signWebhook("segredo", "1700000000", "{\"a\":1}")).toBe(sig);
    expect(signWebhook("outro", "1700000000", "{\"a\":1}")).not.toBe(sig);
  });
});
