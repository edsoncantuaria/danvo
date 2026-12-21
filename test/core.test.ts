import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chaveCheckDigit, csvCell, formatChave, formatDoc, isValidChave, planById, splitChave, UF_CODES, isValidCnpj, maskCnpj } from "../shared/core";
import { detectKind, NfeError, parseEvent, parseNote } from "../server/nfe";
import { verifyMercadoPagoSignature, verifyStripeSignature } from "../server/providers";
import { createHmac } from "node:crypto";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf-8");

describe("chave de acesso", () => {
  it("confere o dígito verificador módulo 11 das fixtures", () => {
    expect(isValidChave("35261211222333000181550010000010421381204576")).toBe(true);
    expect(isValidChave("35261277888999000122550010000000871902174637")).toBe(true);
    expect(isValidChave("35261211222333000181550010000010421381204570")).toBe(false);
    expect(isValidChave("123")).toBe(false);
    expect(chaveCheckDigit("3526121122233300018155001000001042138120457")).toBe(6);
  });
  it("formata chave e documentos", () => {
    expect(formatChave("35261211222333000181550010000010421381204576"))
      .toBe("3526 1211 2223 3300 0181 5500 1000 0010 4213 8120 4576");
    expect(formatDoc("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatDoc("12345678901")).toBe("123.456.789-01");
  });
});

describe("parser NF-e", () => {
  it("lê nfeProc completo: itens, impostos, duplicatas, protocolo", () => {
    const xml = fixture("nfe-1042.xml");
    expect(detectKind(xml)).toBe("note");
    const note = parseNote(xml);
    expect(note.numero).toBe("1042");
    expect(note.status).toBe("autorizada");
    expect(note.protocol).toBe("135261200104201");
    expect(note.chaveValid).toBe(true);
    expect(note.emit.name).toContain("Horizonte");
    expect(note.dest.doc).toBe("44555666000199");
    expect(note.items).toHaveLength(3);
    expect(note.items[0]?.cfop).toBe("5102");
    expect(note.items[0]?.ncm).toBe("39249000");
    expect(note.items[0]?.icmsCents).toBe(23400);
    expect(note.totals.totalCents).toBe(267580);
    expect(note.totals.icmsCents).toBe(44654);
    expect(note.duplicates).toHaveLength(2);
    expect(note.transport.plate).toBe("ABC1D23");
    expect(note.additionalInfo).toContain("fictício");
  });

  it("lê evento de cancelamento e carta de correção", () => {
    const cancel = parseEvent(fixture("evento-cancelamento-87.xml"));
    expect(detectKind(fixture("evento-cancelamento-87.xml"))).toBe("event");
    expect(cancel.type).toBe("110111");
    expect(cancel.typeName).toBe("Cancelamento");
    expect(cancel.chave).toBe("35261277888999000122550010000000871902174637");
    expect(cancel.protocol).toBe("135261200000872");
    const cce = parseEvent(fixture("evento-cce-87.xml"));
    expect(cce.type).toBe("110110");
    expect(cce.correction).toContain("Rua do Comércio 54");
  });

  it("recusa XXE, XML inválido e arquivo que não é NF-e", () => {
    const xxe = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><nfeProc>&xxe;</nfeProc>`;
    expect(() => parseNote(xxe)).toThrowError(NfeError);
    try { parseNote(xxe); } catch (err) { expect((err as NfeError).message).toBe("xml-entities"); }
    expect(() => parseNote("<html><body>oi</body></html>")).toThrowError(NfeError);
    expect(() => detectKind("<foo/>")).toThrowError(NfeError);
    expect(() => parseNote("<nfeProc><NFe>")).toThrowError(NfeError);
  });

  it("nota sem protocolo fica aguardando e denegada pelo cStat", () => {
    const xml = fixture("nfe-87.xml");
    const semProt = xml.replace(/<protNFe[\s\S]*<\/protNFe>/, "");
    expect(parseNote(semProt).status).toBe("aguardando");
    const denegada = xml.replace("<cStat>100</cStat>", "<cStat>110</cStat>");
    expect(parseNote(denegada).status).toBe("denegada");
    const cancelada = xml.replace("<cStat>100</cStat>", "<cStat>101</cStat>");
    expect(parseNote(cancelada).status).toBe("cancelada");
  });
});

describe("planos e csv", () => {
  it("limites coerentes", () => {
    expect(planById("free").notesPerMonth).toBe(20);
    expect(planById("profissional").priceCentsYear).toBe(94800);
    expect(planById("inexistente").id).toBe("free");
  });
  it("escapa célula csv", () => {
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell("simples")).toBe("simples");
  });
});

describe("assinaturas de webhook", () => {
  it("stripe: aceita assinatura válida e recusa inválida", () => {
    const payload = JSON.stringify({ type: "checkout.session.completed" });
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", "whsec_test").update(`${t}.${payload}`).digest("hex");
    expect(verifyStripeSignature(payload, `t=${t},v1=${sig}`, "whsec_test")).toBe(true);
    expect(verifyStripeSignature(payload, `t=${t},v1=deadbeef`, "whsec_test")).toBe(false);
    expect(verifyStripeSignature(payload, undefined, "whsec_test")).toBe(false);
  });
  it("mercado pago: aceita assinatura válida e recusa inválida", () => {
    const manifest = "id:123;request-id:req-1;ts:1700000000;";
    const sig = createHmac("sha256", "segredo").update(manifest).digest("hex");
    expect(verifyMercadoPagoSignature(`ts=1700000000,v1=${sig}`, "req-1", "123", "segredo")).toBe(true);
    expect(verifyMercadoPagoSignature("ts=1700000000,v1=deadbeef", "req-1", "123", "segredo")).toBe(false);
  });
});

describe("splitChave", () => {
  it("separa os nove campos da chave de acesso na ordem oficial", () => {
    const parts = splitChave("35261211222333000181550010000010421381204576");
    expect(parts.map((p) => p.field)).toEqual(["uf", "yearMonth", "cnpj", "model", "serie", "number", "emission", "code", "dv"]);
    expect(parts.map((p) => p.digits).join("")).toBe("35261211222333000181550010000010421381204576");
    expect(parts[0]?.digits).toBe("35");
    expect(parts[2]?.digits).toBe("11222333000181");
    expect(parts[5]?.digits).toBe("000001042");
    expect(parts[8]?.digits).toBe("6");
    expect(UF_CODES["35"]).toBe("SP");
  });
});

describe("CNPJ", () => {
  it("valida dígitos verificadores e aplica máscara", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000182")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("123")).toBe(false);
    expect(maskCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(maskCnpj("1122")).toBe("11.22");
  });
});
