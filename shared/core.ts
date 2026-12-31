export type NoteStatus = "autorizada" | "cancelada" | "denegada" | "aguardando";
export type PlanId = "free" | "essencial" | "profissional" | "escritorio";

export interface Plan {
  id: PlanId;
  name: string;
  notesPerMonth: number;
  priceCentsYear: number;
}

export const PLANS: Plan[] = [
  { id: "free", name: "Livre", notesPerMonth: 20, priceCentsYear: 0 },
  { id: "essencial", name: "Essencial", notesPerMonth: 300, priceCentsYear: 34800 },
  { id: "profissional", name: "Profissional", notesPerMonth: 2000, priceCentsYear: 94800 },
  { id: "escritorio", name: "Escritório", notesPerMonth: 10000, priceCentsYear: 214800 },
];

export function planById(id: string): Plan {
  return PLANS.find((p) => p.id === id) ?? (PLANS[0] as Plan);
}

/** Dígito verificador da chave de acesso NF-e (módulo 11, pesos 2..9 da direita). */
export function chaveCheckDigit(first43: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = first43.length - 1; i >= 0; i -= 1) {
    sum += Number(first43[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest === 0 || rest === 1 ? 0 : 11 - rest;
}

export function isValidChave(chave: string): boolean {
  if (!/^\d{44}$/.test(chave)) return false;
  return chaveCheckDigit(chave.slice(0, 43)) === Number(chave[43]);
}

export function formatChave(chave: string): string {
  return chave.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatDoc(doc: string): string {
  const d = doc.replace(/\D/g, "");
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  return doc;
}

export function money(cents: number, locale = "pt-BR"): string {
  return (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL", currencyDisplay: "narrowSymbol" });
}

export function toCents(value: string | number | undefined | null): number {
  if (value === undefined || value === null || value === "") return 0;
  return Math.round(Number(value) * 100);
}

export function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface Party {
  doc: string;
  name: string;
  fantasy: string;
  ie: string;
  address: string;
  city: string;
  uf: string;
  cep: string;
  phone: string;
  email: string;
}

export interface NoteItem {
  n: number;
  code: string;
  description: string;
  ncm: string;
  cfop: string;
  unit: string;
  qty: number;
  unitPriceCents: number;
  totalCents: number;
  discountCents: number;
  icmsCents: number;
  icmsRate: number;
  ipiCents: number;
  pisCents: number;
  cofinsCents: number;
}

export interface Duplicate { n: string; due: string; valueCents: number }

export interface NoteData {
  chave: string;
  chaveValid: boolean;
  numero: string;
  serie: string;
  model: string;
  nature: string;
  issuedAt: string;
  exitAt: string;
  status: NoteStatus;
  protocol: string;
  protocolAt: string;
  protocolReason: string;
  emit: Party;
  dest: Party;
  items: NoteItem[];
  totals: {
    productsCents: number; icmsBaseCents: number; icmsCents: number;
    ipiCents: number; pisCents: number; cofinsCents: number;
    freightCents: number; insuranceCents: number; discountCents: number;
    otherCents: number; totalCents: number; taxCents: number;
  };
  duplicates: Duplicate[];
  transport: { mode: string; carrier: string; carrierDoc: string; plate: string; uf: string; volumes: string; grossKg: string; netKg: string };
  payment: string;
  additionalInfo: string;
  taxInfo: string;
}

export interface EventData {
  chave: string;
  type: string;
  typeName: string;
  protocol: string;
  at: string;
  reason: string;
  correction: string;
}

export const UF_CODES: Record<string, string> = {
  "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
  "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL", "28": "SE", "29": "BA",
  "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR", "42": "SC", "43": "RS",
  "50": "MS", "51": "MT", "52": "GO", "53": "DF",
};

export type ChaveField = "uf" | "yearMonth" | "cnpj" | "model" | "serie" | "number" | "emission" | "code" | "dv";

export interface ChaveSegment { field: ChaveField; digits: string }

/** Campos da chave de acesso de 44 dígitos, na ordem do layout oficial (2+4+14+2+3+9+1+8+1). */
export function splitChave(chave: string): ChaveSegment[] {
  const sizes: [ChaveField, number][] = [
    ["uf", 2], ["yearMonth", 4], ["cnpj", 14], ["model", 2], ["serie", 3],
    ["number", 9], ["emission", 1], ["code", 8], ["dv", 1],
  ];
  const out: ChaveSegment[] = [];
  let at = 0;
  for (const [field, size] of sizes) {
    out.push({ field, digits: chave.slice(at, at + size) });
    at += size;
  }
  return out;
}

/** Valida CNPJ pelos dois dígitos verificadores (módulo 11). */
export function isValidCnpj(raw: string): boolean {
  const d = raw.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const digit = (len: number): number => {
    let sum = 0; let weight = len - 7;
    for (let i = 0; i < len; i += 1) { sum += Number(d[i]) * weight; weight = weight === 2 ? 9 : weight - 1; }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return digit(12) === Number(d[12]) && digit(13) === Number(d[13]);
}

/** Máscara progressiva 00.000.000/0000-00 enquanto digita. */
export function maskCnpj(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 14);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 12), d.slice(12)];
  let out = parts[0] ?? "";
  if (parts[1]) out += `.${parts[1]}`;
  if (parts[2]) out += `.${parts[2]}`;
  if (parts[3]) out += `/${parts[3]}`;
  if (parts[4]) out += `-${parts[4]}`;
  return out;
}
