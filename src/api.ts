import type { NoteData, NoteStatus } from "../shared/core";

export interface User { id: number; name: string; email: string; plan: string }
export interface Company { id: number; name: string; cnpj: string; hasLogo: boolean }
export interface NoteSummary {
  id: number; chave: string; numero: string; serie: string; issuedAt: string;
  status: NoteStatus; emitName: string; emitDoc: string; destName: string; destDoc: string; totalCents: number;
}
export interface NoteEvent {
  id: number; type: string; typeName: string; protocol: string; at: string; reason: string; correction: string;
}
export interface Emitter { doc: string; name: string; count: number }
export interface ImportResult {
  filename: string; ok: boolean; error?: string; noteId?: number; status?: string; kind?: string; restored?: boolean;
}
export interface Report {
  count: number;
  taxes: { icmsCents: number; ipiCents: number; pisCents: number; cofinsCents: number; freightCents: number; discountCents: number; totalCents: number };
  byStatus: { status: string; count: number; totalCents: number }[];
  byCfop: { cfop: string; items: number; totalCents: number; icmsCents: number }[];
  byEmitter: { doc: string; name: string; count: number; totalCents: number; icmsCents: number }[];
}
export interface Subscription {
  id: number; plan: string; status: string; provider: string; installments: number;
  totalCents: number; paidCents: number; createdAt: string;
}
export interface NotesPage {
  notes: NoteSummary[]; emitters: Emitter[];
  totals: { count: number; totalCents: number }; usage: { used: number; limit: number; plan: string };
}

export interface CheckoutBody { plan?: string; provider: string; installments: number; payNowCents?: number; subscriptionId?: number }

export class ApiError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin", ...init });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "error");
  return data as T;
}
const json = (body: unknown): RequestInit => ({
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export const api = {
  me: () => request<{ user: User | null; companies: Company[] }>("/api/me"),
  register: (name: string, email: string, password: string) => request<{ user: User }>("/api/auth/register", json({ name, email, password })),
  login: (email: string, password: string) => request<{ user: User }>("/api/auth/login", json({ email, password })),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  forgot: (email: string) => request<{ ok: boolean }>("/api/auth/forgot", json({ email })),
  reset: (token: string, password: string) => request<{ ok: boolean }>("/api/auth/reset", json({ token, password })),
  createCompany: (form: FormData) => request<{ company: Company }>("/api/companies", { method: "POST", body: form }),
  updateCompany: (id: number, form: FormData) => request<{ company: Company }>(`/api/companies/${id}`, { method: "PUT", body: form }),
  importFiles: (companyId: number, files: File[]) => {
    const form = new FormData();
    for (const f of files) form.append("files", f);
    return request<{ results: ImportResult[] }>(`/api/companies/${companyId}/import`, { method: "POST", body: form });
  },
  notes: (companyId: number, params: URLSearchParams) =>
    request<NotesPage>(`/api/companies/${companyId}/notes?${params.toString()}`),
  note: (id: number) => request<{ note: NoteSummary & { data: NoteData }; events: NoteEvent[] }>(`/api/notes/${id}`),
  archiveNote: (id: number) => request<{ ok: boolean }>(`/api/notes/${id}`, { method: "DELETE" }),
  restoreNote: (id: number) => request<{ ok: boolean }>(`/api/notes/${id}/restore`, { method: "POST" }),
  report: (companyId: number, params: URLSearchParams) => request<Report>(`/api/companies/${companyId}/report?${params.toString()}`),
  billing: () => request<{
    plan: string; subscriptions: Subscription[];
    providers: { stripe: boolean; mercadopago: boolean }; testMode: { stripe: boolean; mercadopago: boolean };
  }>("/api/billing"),
  cancelSubscription: (id: number) => request<{ ok: boolean; plan: string }>(`/api/billing/subscriptions/${id}/cancel`, { method: "POST" }),
  checkout: (body: CheckoutBody) => request<{ url: string; subscriptionId: number; amountCents: number }>("/api/billing/checkout", json(body)),
};
