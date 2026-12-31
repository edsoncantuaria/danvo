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

async function choosePortuguese(page: Page) {
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("option", { name: "Português (Brasil)" }).click();
}

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

async function register(page: Page, email: string) {
  await page.goto("/");
  if (await page.getByRole("button", { name: "Language" }).isVisible()) await choosePortuguese(page);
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every NF-e key, checked field by field.");
  await expect(page.getByText("Illustrative example")).toBeVisible();
  await choosePortuguese(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cada chave de NF-e, conferida campo a campo.");
  await expect(page.getByText("Exemplo ilustrativo")).toBeVisible();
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

  // planos só no menu do avatar; sem chaves de pagamento o checkout não é oferecido como configurado
  await expect(page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button")).toHaveText(["Notas", "Relatório", "Empresa"]);
  await page.getByRole("button", { name: "Menu da conta" }).click();
  await page.getByRole("menuitem", { name: "Planos e conta" }).click();
  await expect(page.getByRole("heading", { name: "Plano e pagamento" })).toBeVisible();
  await expect(page.getByText("R$ 948,00/ano").first()).toBeVisible();
  await page.getByRole("button", { name: "Notas", exact: true }).click();
  await page.reload();

  // persistência após recarregar e relogar
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Menu da conta" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cada chave de NF-e");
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

  // mobile 390: gaveta de navegação, cartões e folha
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".tabbar")).toHaveCount(0);
  await noOverflow(page);
  await page.getByRole("button", { name: /NF-e 1042/ }).click();
  await expect(page.getByRole("dialog", { name: "Notas" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar folha" }).click();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("dialog", { name: "Navegação principal" }).getByRole("button", { name: "Relatório" }).click();
  await expect(page.getByRole("heading", { name: "Relatório do período" })).toBeVisible();
  await noOverflow(page);
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Navegação principal" })).toBeHidden();
  await page.setViewportSize({ width: 320, height: 640 });
  await noOverflow(page);

  expect(errors).toEqual([]);
});

test("movimento reduzido mostra a chave já conferida, sem varredura", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByText("Check digit matches")).toBeVisible({ timeout: 1000 });
  await expect(page.locator(".key li").last()).toHaveCSS("opacity", "1", { timeout: 1000 });
  await ctx.close();
});

test("landing em 390 e 320 nos três idiomas: nada cortado nem rolagem lateral", async ({ page }) => {
  await page.goto("/");
  for (const [option, width] of [["English (US)", 390], ["Português (Brasil)", 320], ["Español (España)", 320]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: /^(Language|Idioma)$/ }).click();
    await page.getByRole("option", { name: option }).click();
    await noOverflow(page);
    const clipped = await page.locator(".key li").evaluateAll((els) => els.filter((el) =>
      el.scrollWidth > el.clientWidth || el.getBoundingClientRect().right > window.innerWidth).length);
    expect(clipped).toBe(0);
  }
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await noOverflow(page);
});
