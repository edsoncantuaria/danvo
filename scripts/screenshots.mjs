import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PORT = 8894;
const base = `http://127.0.0.1:${PORT}`;
const dbFile = "/tmp/kevlo-screenshots.db";
rmSync(dbFile, { force: true });
mkdirSync("capturas", { recursive: true });
mkdirSync(join("docs", "assets"), { recursive: true });

const server = spawn("node", ["--import", "tsx", "server/index.ts"], {
  env: { ...process.env, PORT: String(PORT), KEVLO_DB: dbFile },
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
      const [r, g, b] = bar ? [23, 26, 33] : sheet ? [255, 255, 255] : [30, 20, 41];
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
  const widths = [390, 768, 1366, 1440];

  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: width < 800 ? 844 : 900 } });
    await page.goto(base);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `capturas/landing-${width}.png` });
    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base);
  await page.getByRole("button", { name: "Importar notas" }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Contadora Exemplo");
  await page.getByLabel("E-mail", { exact: true }).fill("capturas@kevlo.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).last().click();
  await page.getByLabel("Nome da empresa", { exact: true }).fill("Escritório Exemplo");
  await page.getByLabel("CNPJ da empresa", { exact: true }).fill("11222333000181");
  writeFileSync("/tmp/kevlo-logo.png", PNG_1PX);
  await page.locator('input[type="file"]').first().setInputFiles("/tmp/kevlo-logo.png");
  await page.getByRole("button", { name: "Criar empresa" }).click();
  await page.locator(".import-btn input").first().setInputFiles([
    join(process.cwd(), "test", "fixtures", "nfe-1042.xml"),
    join(process.cwd(), "test", "fixtures", "nfe-87.xml"),
    join(process.cwd(), "test", "fixtures", "evento-cancelamento-87.xml"),
  ]);
  await page.getByRole("heading", { name: /Distribuidora Horizonte/ }).waitFor();
  await page.waitForTimeout(6800);
  await page.screenshot({ path: "capturas/folha-1440.png" });

  await page.getByRole("button", { name: "Relatório" }).first().click();
  await page.getByRole("heading", { name: /Relatório do período/ }).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/relatorio-1440.png" });

  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/relatorio-${width}.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Notas", exact: true }).last().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "capturas/pilha-390.png" });
  await page.locator(".note-card", { hasText: "Nº 1042" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "capturas/folha-390.png" });

  await browser.close();
  copyFileSync("capturas/landing-1440.png", "docs/assets/landing-1440.png");
  copyFileSync("capturas/folha-1440.png", "docs/assets/folha-1440.png");
  copyFileSync("capturas/relatorio-1440.png", "docs/assets/relatorio-1440.png");
  copyFileSync("capturas/folha-390.png", "docs/assets/folha-390.png");
  process.stdout.write("screenshots done\n");
} finally {
  server.kill();
}
