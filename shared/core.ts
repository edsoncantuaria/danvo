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
  return (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL" });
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
