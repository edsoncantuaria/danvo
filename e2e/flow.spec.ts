import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const fixture = (name: string) => ({
  name, mimeType: "text/xml", buffer: readFileSync(join(process.cwd(), "test", "fixtures", name)),
});
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);
const INVALID_XML = { name: "quebrado.xml", mimeType: "text/xml", buffer: Buffer.from("<foo>nao e nota</foo>") };

async function register(page: Page, email: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /Importar XMLs/ }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Contadora Exemplo");
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-123");
  await page.getByRole("button", { name: /Criar conta e importar XML/ }).click();
  await expect(page.getByRole("heading", { name: "Empresa", exact: true })).toBeVisible();
}

test("jornada completa: acesso, empresa, lote com erro, folha, filtros, arquivar com desfazer, relatório, exportação, persistência", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Conferir a nota");
  await expect(page.getByText("Nota de exemplo com dados fictícios.")).toBeVisible();
  await register(page, "e2e@danvo.example.com");

  // empresa: validação de CNPJ e logo
  await page.getByLabel("Nome da empresa").fill("Escritório Exemplo");
  await page.getByLabel("CNPJ", { exact: true }).fill("11222333000182");
  await page.getByRole("button", { name: "Cadastrar empresa" }).click();
  await expect(page.getByText(/CNPJ inválido/)).toBeVisible();
  await page.getByLabel("CNPJ", { exact: true }).fill("11222333000181");
  await expect(page.getByLabel("CNPJ", { exact: true })).toHaveValue("11.222.333/0001-81");
  await page.locator('input[type="file"]').first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG_1PX });
  await page.getByRole("button", { name: "Cadastrar empresa" }).click();
  await expect(page.getByText("Empresa cadastrada.")).toBeVisible();

  // vazio guiado e lote com arquivo quebrado: o resto do lote entra
  await expect(page.getByText("Solte os XMLs aqui")).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles([
    fixture("nfe-1042.xml"), fixture("nfe-87.xml"), fixture("evento-cancelamento-87.xml"), INVALID_XML,
  ]);
  await expect(page.getByText(/quebrado\.xml: arquivo inválido/)).toBeVisible();
  await expect(page.getByText("3 de 4 arquivos importados")).toBeVisible();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(2);
  await expect(page.getByText("Cancelada").first()).toBeVisible();
  await expect(page.getByText("Papelaria Vetor Fictícia EIRELI")).toBeVisible();

  // folha com a chave decodificada
  await page.getByRole("button", { name: "Abrir primeira nota" }).click();
  const drawer = page.getByRole("dialog", { name: "Notas" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Dígito verificador confere").first()).toBeVisible();
  await drawer.getByRole("button", { name: /Número da nota: 000001042|Número da nota: 000000087/ }).hover();
  await expect(drawer.locator(".read")).toContainText("Nº");
  await drawer.getByRole("tab", { name: "Impostos" }).click();
  await expect(drawer.getByText("Base ICMS")).toBeVisible();
  await drawer.getByRole("tab", { name: "Fiscal" }).click();
  await expect(drawer.getByRole("img", { name: /^3526/ })).toBeVisible();
  await expect(drawer.getByText(/Autorizado o uso/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  // reimportação duplicada tratada
  await page.locator('input[type="file"]').first().setInputFiles([fixture("nfe-1042.xml")]);
  await expect(page.getByText(/já está na lista \(mesma chave\)/)).toBeVisible();

  // busca e filtros com chips
  await page.getByPlaceholder(/Buscar número/).fill("horizonte");
  await expect(rows).toHaveCount(1);
  await page.getByPlaceholder(/Buscar número/).fill("");
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Filtros" }).click();
  await page.getByRole("button", { name: "Todos os status" }).click();
  await page.getByRole("option", { name: "Cancelada" }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Todos os emitentes" }).click();
  await page.getByPlaceholder("Buscar emitente").fill("papelaria");
  await page.getByRole("option", { name: /Papelaria/ }).click();
  await expect(page.locator(".chips .chip")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Remover filtro: Cancelada/ }).click();
  await page.getByRole("button", { name: /Remover filtro: Papelaria/ }).click();
  await expect(rows).toHaveCount(2);

  // arquivar com confirmação, desfazer, arquivar de novo e restaurar pela reimportação
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await page.getByRole("button", { name: "Ações da nota" }).click();
  await page.getByRole("menuitem", { name: "Arquivar nota" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Arquivar esta nota?");
  await page.getByRole("button", { name: "Arquivar nota" }).last().click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await page.getByRole("button", { name: "Ações da nota" }).click();
  await page.getByRole("menuitem", { name: "Arquivar nota" }).click();
  await page.getByRole("button", { name: "Arquivar nota" }).last().click();
  await expect(rows).toHaveCount(1);
  await page.locator('input[type="file"]').first().setInputFiles([fixture("nfe-1042.xml")]);
  await expect(page.getByText(/restaurada da lista arquivada/)).toBeVisible();
  await expect(rows).toHaveCount(2);

  // relatório reflete o lote e o emitente filtra a lista
  await page.getByRole("button", { name: "Relatório" }).first().click();
  await expect(page.getByRole("heading", { name: "Relatório do período" })).toBeVisible();
  await expect(page.getByText("R$ 5.355,80").first()).toBeVisible();
  await expect(page.getByText("5102").first()).toBeVisible();
  await page.getByRole("button", { name: "Distribuidora Horizonte Fictícia LTDA" }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: /Remover filtro/ }).click();
  await expect(rows).toHaveCount(2);

  // exportação com a nota criada no fluxo
  await page.getByRole("button", { name: "Exportar lista" }).click();
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar arquivo" }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toBe("danvo-notes.csv");
  const stream = await csv.createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(c as Buffer);
  expect(Buffer.concat(chunks).toString("utf-8")).toContain("35261211222333000181550010000010421381204576");
  await page.getByRole("button", { name: "Exportar lista" }).click();
  await page.getByText("Backup com XML").click();
  const backup = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar arquivo" }).click();
  expect((await backup).suggestedFilename()).toBe("danvo-backup.json");

  // menu recolhível com estado persistido
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expandir menu" })).toBeVisible();
  await page.getByRole("button", { name: "Expandir menu" }).click();

  // persistência após recarregar e relogar
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Sair" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Conferir a nota");
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.getByLabel("E-mail", { exact: true }).fill("e2e@danvo.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-123");
  await page.getByRole("button", { name: "Entrar" }).last().click();
  await expect(rows).toHaveCount(2);

  // isolamento: outra conta não vê as notas
  const other = await context.browser()!.newContext({ viewport: { width: 1440, height: 900 } });
  const second = await other.newPage();
  await register(second, "outra@danvo.example.com");
  await second.getByLabel("Nome da empresa").fill("Outra Empresa");
  await second.getByRole("button", { name: "Cadastrar empresa" }).click();
  await expect(second.getByText("Solte os XMLs aqui")).toBeVisible();
  await expect(second.locator("tbody tr")).toHaveCount(0);
  await other.close();

  // idiomas
  await page.getByRole("button", { name: "Idioma" }).click();
  await page.getByRole("option", { name: "English (US)" }).click();
  await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "Português (Brasil)" }).click();

  // mobile 390: barra inferior, cartões e folha
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".tabbar")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await expect(page.getByRole("dialog", { name: "Notas" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar folha" }).click();
  await page.getByRole("button", { name: "Relatório" }).last().click();
  await expect(page.getByRole("heading", { name: "Relatório do período" })).toBeVisible();

  expect(errors).toEqual([]);
});

test("movimento reduzido mostra a chave já conferida, sem varredura", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByText("Dígito verificador confere").first()).toBeVisible({ timeout: 1000 });
  await ctx.close();
});
