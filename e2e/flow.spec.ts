import { expect, test } from "@playwright/test";
import { join } from "node:path";

const fixture = (name: string) => join(process.cwd(), "test", "fixtures", name);
const PNG_1PX = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

test("fluxo completo: cadastro, empresa com logo, lote, folha, busca, exportação, relatório", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(String(err)));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Solte o XML/i })).toBeVisible();
  await expect(page.getByText("Folha de exemplo, dados fictícios")).toBeVisible();

  await page.getByRole("button", { name: "Importar notas" }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Contadora Exemplo");
  await page.getByLabel("E-mail", { exact: true }).fill("e2e@kevlo.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).last().click();

  await expect(page.getByRole("heading", { name: "Empresa", exact: true })).toBeVisible();
  await page.getByLabel("Nome da empresa").fill("Escritório Exemplo");
  await page.getByLabel("CNPJ da empresa").fill("11222333000181");
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "logo.png", mimeType: "image/png", buffer: PNG_1PX,
  });
  await page.getByRole("button", { name: "Criar empresa" }).click();

  await expect(page.getByText("Importar notas").first()).toBeVisible();
  await page.locator(".import-btn input").first().setInputFiles([
    fixture("nfe-1042.xml"), fixture("nfe-87.xml"), fixture("evento-cancelamento-87.xml"),
  ]);
  await expect(page.getByText(/entrou na pilha/).first()).toBeVisible();

  await expect(page.getByRole("heading", { name: /Distribuidora Horizonte/ })).toBeVisible();
  await expect(page.getByText("Caixa organizadora 30L tampa violeta").first()).toBeVisible();
  await expect(page.getByText("3526 1211 2223 3300")).toBeVisible();
  await expect(page.getByText(/dígito verificador confere/)).toBeVisible();
  await expect(page.getByText("R$ 2.675,80").first()).toBeVisible();

  const stack = page.locator(".note-card");
  await expect(stack).toHaveCount(2);
  await expect(page.getByText("Cancelada").first()).toBeVisible();

  await page.getByPlaceholder(/Buscar por número/).fill("horizonte");
  await expect(stack).toHaveCount(1);
  await page.getByPlaceholder(/Buscar por número/).fill("");
  await expect(stack).toHaveCount(2);

  await page.getByRole("button", { name: "Filtros" }).click();
  await page.locator(".filters-pop").getByRole("button", { name: "Todos os status" }).click();
  await page.locator(".filters-pop").getByRole("option", { name: "Cancelada", exact: true }).click();
  await expect(stack).toHaveCount(1);
  await page.locator(".filters-btn").click();
  await page.locator(".chip").click();
  await expect(stack).toHaveCount(2);

  await page.locator(".note-card", { hasText: "Nº 1042" }).click();
  await page.getByRole("button", { name: "Impostos", exact: true }).click();
  await expect(page.getByText("Base ICMS")).toBeVisible();
  await page.getByRole("button", { name: "Fiscal", exact: true }).click();
  await expect(page.getByText(/135261200104201/)).toBeVisible();
  await page.getByRole("button", { name: "Itens", exact: true }).click();
  await expect(page.getByText("Caixa organizadora 30L tampa violeta").first()).toBeVisible();

  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ações da folha" }).click();
  await page.getByRole("menuitem", { name: "Exportar", exact: true }).click();
  await page.getByRole("button", { name: "Exportar notas CSV" }).click();
  const csv = await csvDownload;
  expect(csv.suggestedFilename()).toBe("kevlo-notes.csv");
  await expect(page.getByText("Exportação gerada")).toBeVisible();
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ações da folha" }).click();
  await page.getByRole("menuitem", { name: "Exportar", exact: true }).click();
  await page.getByRole("button", { name: "Exportar itens JSON" }).click();
  expect((await jsonDownload).suggestedFilename()).toBe("kevlo-items.json");

  await page.getByPlaceholder(/Buscar por número/).fill("sem-nota-xyz");
  await expect(page.getByText("Escolha uma nota na pilha")).toBeVisible();
  await expect(page.getByRole("button", { name: "Importar XML" })).toBeVisible();
  await page.getByPlaceholder(/Buscar por número/).fill("");
  await expect(stack).toHaveCount(2);

  await page.getByRole("button", { name: "Relatório" }).first().click();
  await expect(page.getByRole("heading", { name: /Relatório do período/ })).toBeVisible();
  await expect(page.getByText("Por CFOP")).toBeVisible();
  await expect(page.getByText("5102").first()).toBeVisible();

  await page.getByRole("button", { name: "Planos" }).first().click();
  await expect(page.getByText(/Pagamento ainda não configurado/)).toBeVisible();
  await expect(page.getByText("Profissional").first()).toBeVisible();

  for (const width of [390, 768, 1366, 1440]) {
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `overflow em ${width}px`).toBeLessThanOrEqual(0);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Notas", exact: true }).last().click();
  await expect(page.locator(".note-card").first()).toBeVisible();
  await page.locator(".note-card").first().click();
  await expect(page.getByRole("button", { name: "Voltar" })).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.locator(".note-card").first()).toBeVisible();

  expect(errors).toEqual([]);
});
