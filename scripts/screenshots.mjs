import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PORT = 8894;
const base = `http://127.0.0.1:${PORT}`;
const OUT = process.env.SHOT_DIR ?? "capturas";
const dbFile = "/tmp/danvo-screenshots.db";
rmSync(dbFile, { force: true });
mkdirSync(OUT, { recursive: true });
mkdirSync(join("docs", "assets"), { recursive: true });

const server = spawn("node", ["--import", "tsx", "server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), DANVO_DB: dbFile },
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
      const [r, g, b] = bar ? [42, 12, 23] : sheet ? [255, 255, 255] : [94, 27, 49];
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
const PNG_1PX = makeLogo();

try {
  await waitHealth();
  const browser = await chromium.launch();
  const fx = (name) => join(process.cwd(), "test", "fixtures", name);
  const shot = (page, name) => page.screenshot({ path: join(OUT, `${name}.png`) });

  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width < 800 ? 844 : 900 } });
    await page.goto(base);
    await page.waitForTimeout(2400);
    await shot(page, width === 1440 ? "landing-inicial-1440" : "landing-390");
    if (width === 1440) {
      await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(1500); await shot(page, "landing-meio-1440");
      await page.evaluate(() => window.scrollTo(0, 99999)); await page.waitForTimeout(1200); await shot(page, "landing-fim-1440");
    }
    await page.close();
  }

  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await og.goto(base);
  await og.waitForTimeout(2400);
  await og.screenshot({ path: join("public", "og.png") });
  await og.close();

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base);
  await page.getByRole("button", { name: /Importar XMLs/ }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "acesso-1440");
  await page.getByLabel("Nome", { exact: true }).fill("Contadora Exemplo");
  await page.getByLabel("E-mail", { exact: true }).fill("capturas@danvo.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-123");
  await page.getByRole("button", { name: /Criar conta e importar XML/ }).click();
  await page.getByRole("heading", { name: "Empresa", exact: true }).waitFor();
  await page.getByLabel("Nome da empresa").fill("Escritório Exemplo Contábil");
  await page.getByLabel("CNPJ", { exact: true }).fill("11222333000181");
  writeFileSync("/tmp/danvo-logo.png", PNG_1PX);
  await page.locator('input[type="file"]').first().setInputFiles("/tmp/danvo-logo.png");
  await page.waitForTimeout(300);
  await shot(page, "empresa-1440");
  await page.getByRole("button", { name: "Cadastrar empresa" }).click();
  await page.getByRole("heading", { name: "Notas" }).waitFor();
  await page.waitForTimeout(600);
  await shot(page, "importacao-vazia-1440");
  await page.locator('input[type="file"]').first().setInputFiles([
    fx("nfe-1042.xml"), fx("nfe-87.xml"), fx("evento-cancelamento-87.xml"),
  ]);
  await page.getByRole("table").waitFor();
  await page.waitForTimeout(500);
  await shot(page, "sistema-1440");
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await page.waitForTimeout(2600);
  await shot(page, "folha-1440");
  await page.getByRole("tab", { name: "Impostos" }).click(); await page.waitForTimeout(400); await shot(page, "folha-impostos-1440");
  await page.getByRole("tab", { name: "Fiscal" }).click(); await page.waitForTimeout(400); await shot(page, "folha-fiscal-1440");
  await page.getByRole("button", { name: "Fechar folha" }).click();
  await page.getByRole("button", { name: "Filtros" }).click(); await page.waitForTimeout(250); await shot(page, "filtros-1440");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Exportar lista" }).click(); await page.waitForTimeout(250); await shot(page, "exportacao-1440");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Relatório" }).first().click();
  await page.getByRole("heading", { name: /Relatório do período/ }).waitFor();
  await page.waitForTimeout(400);
  await shot(page, "relatorio-1440");
  await page.getByRole("button", { name: "Recolher menu" }).click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Notas" }).first().click();
  await page.waitForTimeout(500); await shot(page, "sistema-menu-recolhido-1440");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await shot(page, "sistema-390");
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await page.waitForTimeout(2600);
  await shot(page, "folha-390");
  await page.getByRole("button", { name: "Fechar folha" }).click();
  await page.getByRole("button", { name: "Relatório" }).last().click();
  await page.waitForTimeout(500);
  await shot(page, "relatorio-390");
  await browser.close();
  for (const name of ["landing-inicial-1440", "sistema-1440", "folha-1440", "relatorio-1440", "folha-390"]) {
    copyFileSync(join(OUT, `${name}.png`), join("docs", "assets", `${name}.png`));
  }
  process.stdout.write("screenshots done\n");
} finally {
  server.kill();
}
