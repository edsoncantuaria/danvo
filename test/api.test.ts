import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { app } from "../server/app";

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
      name: "Contadora Exemplo", email: "teste@kevlo.example.com", password: "senha-forte-123",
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
    const forgot = await call("/api/auth/forgot", jsonInit({ email: "teste@kevlo.example.com" }));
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

  it("webhook com assinatura inválida é recusado e rota protegida exige sessão", async () => {
    const hook = await app.request("/api/webhooks/stripe", {
      method: "POST", headers: { "stripe-signature": "t=1,v1=deadbeef" }, body: "{}",
    });
    expect(hook.status).toBe(400);
    const anon = await app.request("/api/billing");
    expect(anon.status).toBe(401);
  });
});
