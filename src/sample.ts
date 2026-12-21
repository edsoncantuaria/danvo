import type { NoteData } from "../shared/core";

/** Nota fictícia usada só na landing e nas capturas; sem valor fiscal. */
export const sampleNote: NoteData = {
  chave: "35261211222333000181550010000010421381204576", chaveValid: true,
  numero: "1042", serie: "1", model: "55", nature: "Venda de mercadoria",
  issuedAt: "2026-12-08T10:24:00-03:00", exitAt: "", status: "autorizada",
  protocol: "135261200104201", protocolAt: "2026-12-08T10:24:05-03:00", protocolReason: "Autorizado o uso da NF-e",
  emit: { doc: "11222333000181", name: "Distribuidora Horizonte Fictícia LTDA", fantasy: "Horizonte", ie: "110042490114", address: "Rua das Palmeiras, 1200, Centro", city: "São Paulo", uf: "SP", cep: "01001000", phone: "1133334444", email: "" },
  dest: { doc: "44555666000199", name: "Mercado Central Exemplo ME", fantasy: "", ie: "123456789110", address: "Av. Paulista, 900, Bela Vista", city: "São Paulo", uf: "SP", cep: "04538133", phone: "", email: "contato@exemplo-ficticio.com.br" },
  items: [
    { n: 1, code: "SKU-001", description: "Caixa organizadora 30L tampa cinza", ncm: "39249000", cfop: "5102", unit: "UN", qty: 40, unitPriceCents: 3250, totalCents: 130000, discountCents: 0, icmsCents: 23400, icmsRate: 18, ipiCents: 6500, pisCents: 2145, cofinsCents: 9880 },
    { n: 2, code: "SKU-002", description: "Etiqueta adesiva rolo 1000 un", ncm: "48211000", cfop: "5102", unit: "CX", qty: 12, unitPriceCents: 4890, totalCents: 58680, discountCents: 0, icmsCents: 10562, icmsRate: 18, ipiCents: 0, pisCents: 968, cofinsCents: 4460 },
    { n: 3, code: "SKU-003", description: "Fita de arquear 12mm rolo 1000m", ncm: "39202019", cfop: "5101", unit: "UN", qty: 8, unitPriceCents: 7425, totalCents: 59400, discountCents: 0, icmsCents: 10692, icmsRate: 18, ipiCents: 0, pisCents: 980, cofinsCents: 4514 },
  ],
  totals: { productsCents: 248080, icmsBaseCents: 248080, icmsCents: 44654, ipiCents: 6500, pisCents: 4093, cofinsCents: 18854, freightCents: 18000, insuranceCents: 0, discountCents: 5000, otherCents: 0, totalCents: 267580, taxCents: 74101 },
  duplicates: [{ n: "001", due: "2027-01-07", valueCents: 133790 }, { n: "002", due: "2027-02-06", valueCents: 133790 }],
  transport: { mode: "0", carrier: "Transportes Exemplo Fictício LTDA", carrierDoc: "11222333000181", plate: "ABC1D23", uf: "SP", volumes: "3", grossKg: "45.000", netKg: "42.500" },
  payment: "15",
  additionalInfo: "Documento fictício de exemplo. Sem valor fiscal.",
  taxInfo: "",
};
