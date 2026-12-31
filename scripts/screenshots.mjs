import { chromium } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const PORT = 8894;
const base = `http://127.0.0.1:${PORT}`;
const OUT = process.env.SHOT_DIR ?? "capturas";
const dbFile = "/tmp/danvo-screenshots.db";
rmSync(dbFile, { force: true });
mkdirSync(OUT, { recursive: true });
mkdirSync(join("docs", "assets"), { recursive: true });

const server = spawn("node", ["--import", "tsx", "server/index.ts"], {
  // credencial falsa de teste: mostra o aviso de pagamento sem falar com o provedor
  env: { ...process.env, PORT: String(PORT), DANVO_DB: dbFile, STRIPE_SECRET_KEY: "", MERCADO_PAGO_ACCESS_TOKEN: "TEST-capturas" },
  stdio: "ignore",
});

async function waitHealth() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("server did not start");
}

import { deflateSync } from "node:zlib";
function makeLogo() {
  const size = 160; const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x += 1) {
      const bar = x > 34 && x < 126 && y > 96 && y < 128 && ((x - 34) % 12) < 6;
      const sheet = x > 34 && x < 126 && y > 24 && y < 136;
      const [r, g, b] = bar ? [20, 33, 38] : sheet ? [255, 255, 255] : [11, 85, 99];
      row.set([r, g, b, 255], 1 + x * 4);
    }
    rows.push(row);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
  });
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const byte of body) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([len, body, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0)),
  ]);
}

try {
  await waitHealth();
  const browser = await chromium.launch();
  const fx = (name) => join(process.cwd(), "test", "fixtures", name);
  const shot = async (page, name, fullPage = false) => {
    await page.waitForTimeout(450);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 0) throw new Error(`${name}: rolagem lateral de ${overflow}px`);
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage });
  };

  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await og.goto(base);
  await og.waitForTimeout(2400);
  await og.screenshot({ path: join("public", "og.png") });
  await og.close();

  // conta e dados de exemplo, criados uma vez
  const account = { name: "Contadora Exemplo", email: "capturas@danvo.example.com", password: "senha-forte-123" };
  const seed = await browser.newContext({ baseURL: base });
  await seed.request.post("/api/auth/register", { data: account });
  const created = await seed.request.post("/api/companies", { multipart: {
    name: "Escritório Exemplo Contábil", cnpj: "11222333000181", logo: { name: "logo.png", mimeType: "image/png", buffer: makeLogo() },
  } });
  const companyId = (await created.json()).company.id;
  for (const name of ["nfe-1042.xml", "nfe-87.xml", "evento-cancelamento-87.xml"]) {
    await seed.request.post(`/api/companies/${companyId}/import`, { multipart: { files: { name, mimeType: "text/xml", buffer: readFileSync(fx(name)) } } });
  }
  const db = new DatabaseSync(dbFile);
  db.prepare("INSERT INTO subscriptions (user_id, plan, status, provider, installments, total_cents, paid_cents, created_at) VALUES (1, 'essencial', 'partial', 'mercadopago', 3, 34800, 17400, ?)").run(new Date().toISOString());
  db.close();
  await seed.close();

  const words = {
    en: { login: "Sign in", account: "Account menu", plans: "Plans and account", report: "Report", company: "Company", menu: "Open menu", close: "Close sheet", nav: "Main navigation", subscribe: "Subscribe" },
    pt: { login: "Entrar", account: "Menu da conta", plans: "Planos e conta", report: "Relatório", company: "Empresa", menu: "Abrir menu", close: "Fechar folha", nav: "Navegação principal", subscribe: "Contratar plano" },
    es: { login: "Entrar", account: "Menú de la cuenta", plans: "Planes y cuenta", report: "Informe", company: "Empresa", menu: "Abrir menú", close: "Cerrar hoja", nav: "Navegación principal", subscribe: "Contratar plan" },
  };
  for (const [locale, w] of Object.entries(words)) {
    for (const [width, height] of [[1440, 900], [390, 844]]) {
      const tagName = `${locale}-${width}`;
      const ctx = await browser.newContext({ viewport: { width, height } });
      await ctx.addInitScript((value) => localStorage.setItem("danvo-locale", value), locale);
      const page = await ctx.newPage();
      await page.goto(base);
      await page.waitForTimeout(2000);
      await shot(page, `landing-${tagName}`, true);
      await page.getByRole("button", { name: w.login, exact: true }).click();
      await shot(page, `login-${tagName}`);
      await page.locator('input[type="email"]').fill(account.email);
      await page.locator("#pw").fill(account.password);
      await page.locator('form button[type="submit"]').click();
      await page.getByRole("button", { name: /NF-e 1042/ }).waitFor();
      await shot(page, `notas-${tagName}`);
      await page.getByRole("button", { name: /NF-e 1042/ }).click();
      await page.waitForTimeout(2200);
      await shot(page, `folha-${tagName}`);
      await page.getByRole("button", { name: w.close }).click();
      const open = async (name) => {
        if (width < 761) {
          await page.getByRole("button", { name: w.menu }).click();
          await page.getByRole("dialog", { name: w.nav }).getByRole("button", { name }).click();
        } else await page.getByRole("navigation", { name: w.nav }).getByRole("button", { name }).click();
        await page.evaluate(() => window.scrollTo(0, 0));
      };
      await open(w.report);
      await page.locator(".big").waitFor();
      await shot(page, `relatorio-${tagName}`, true);
      await open(w.company);
      await shot(page, `empresa-${tagName}`, true);
      await page.getByRole("button", { name: w.account }).click();
      await page.getByRole("menuitem", { name: w.plans }).click();
      await page.locator(".subs").waitFor();
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, `planos-${tagName}`, true);
      await page.getByRole("button", { name: w.subscribe, exact: true }).click();
      await shot(page, `pagamento-teste-${tagName}`);
      await ctx.close();
    }
  }
  await browser.close();
  const assets = { "landing-inicial-1440": "landing-en-1440", "sistema-1440": "notas-en-1440", "folha-1440": "folha-en-1440", "relatorio-1440": "relatorio-en-1440", "folha-390": "folha-en-390" };
  for (const [target, source] of Object.entries(assets)) copyFileSync(join(OUT, `${source}.png`), join("docs", "assets", `${target}.png`));
  copyFileSync(join(OUT, "landing-pt-1440.png"), join(OUT, "landing-1440.png"));
  copyFileSync(join(OUT, "landing-pt-390.png"), join(OUT, "landing-390.png"));
  process.stdout.write("screenshots done\n");
} finally {
  server.kill();
}
