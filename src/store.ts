import { computed, reactive, ref, watch } from "vue";
import type { NoteData } from "../shared/core";
import { api, ApiError } from "./api";
import type { Company, Emitter, NoteEvent, NoteSummary, Report, Subscription, User } from "./api";
import { fill, t } from "./i18n";

export type View = "landing" | "auth" | "app";
export type Section = "notes" | "report" | "company" | "plans";
export type AuthMode = "login" | "register" | "forgot" | "reset";

export interface ToastItem {
  id: number; text: string; kind: "ok" | "err"; actionLabel?: string; action?: () => void;
}

export const view = ref<View>("landing");
export const section = ref<Section>("notes");
export const authMode = ref<AuthMode>("register");
export const authError = ref("");
export const authNotice = ref("");
export const resetToken = ref(new URLSearchParams(location.search).get("reset") ?? "");
if (resetToken.value) { view.value = "auth"; authMode.value = "reset"; }

export const user = ref<User | null>(null);
export const companies = ref<Company[]>([]);
export const company = computed(() => companies.value[0] ?? null);

export const notes = ref<NoteSummary[]>([]);
export const emitters = ref<Emitter[]>([]);
export const totals = ref({ count: 0, totalCents: 0 });
export const usage = ref({ used: 0, limit: 20, plan: "free" });
export const notesLoaded = ref(false);
export const selectedId = ref<number | null>(null);
export const selectedData = ref<NoteData | null>(null);
export const selectedEvents = ref<NoteEvent[]>([]);
export const report = ref<Report | null>(null);
export const subscriptions = ref<Subscription[]>([]);
export const providers = ref({ stripe: false, mercadopago: false });
export const importing = ref(false);
export const toasts = ref<ToastItem[]>([]);

export const filters = reactive({ q: "", status: "", emit: "", from: "", to: "", sort: "recent" });
export const hasFilters = computed(() => Boolean(filters.q.trim() || filters.status || filters.emit || filters.from || filters.to));

let toastId = 0;
export function toast(text: string, kind: "ok" | "err" = "ok", actionLabel?: string, action?: () => void): void {
  const id = ++toastId;
  toasts.value.push({ id, text, kind, actionLabel, action });
  setTimeout(() => dismissToast(id), 8000);
}
export function dismissToast(id: number): void { toasts.value = toasts.value.filter((x) => x.id !== id); }

export function statusLabel(s: string): string {
  const map: Record<string, string> = {
    autorizada: t.value.authorized, cancelada: t.value.cancelled, denegada: t.value.denied, aguardando: t.value.waiting,
  };
  return map[s] ?? s;
}

export function errorText(err: unknown): string {
  const code = err instanceof ApiError ? err.code : "";
  const map: Record<string, string> = {
    "bad-credentials": t.value.badCredentials, "email-taken": t.value.emailTaken, "invalid-input": t.value.invalidInput,
    "smtp-not-configured": t.value.smtpMissing, "provider-not-configured": t.value.noProvider,
    "logo-invalid": t.value.logoInvalid, "logo-too-large": t.value.logoInvalid, "rate-limit": t.value.rateLimit,
    "files-count": t.value.filesCount, "token-invalid": t.value.tokenInvalid,
  };
  return map[code] ?? t.value.errorGeneric;
}

function filterParams(): URLSearchParams {
  const p = new URLSearchParams();
  if (filters.q.trim()) p.set("q", filters.q.trim());
  if (filters.status) p.set("status", filters.status);
  if (filters.emit) p.set("emit", filters.emit);
  if (filters.from) p.set("from", filters.from);
  if (filters.to) p.set("to", filters.to);
  p.set("sort", filters.sort);
  return p;
}

export async function loadNotes(): Promise<void> {
  if (!company.value) return;
  const data = await api.notes(company.value.id, filterParams());
  notes.value = data.notes; emitters.value = data.emitters; totals.value = data.totals; usage.value = data.usage;
  notesLoaded.value = true;
  if (selectedId.value && !notes.value.some((n) => n.id === selectedId.value)) closeNote();
}
export async function loadReport(): Promise<void> {
  if (!company.value) return;
  report.value = await api.report(company.value.id, filterParams());
}
export async function reload(): Promise<void> { await Promise.all([loadNotes(), loadReport()]); }

let filterTimer: ReturnType<typeof setTimeout> | undefined;
watch(filters, () => {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => { void reload(); }, 250);
});
export function clearFilters(): void {
  filters.q = ""; filters.status = ""; filters.emit = ""; filters.from = ""; filters.to = ""; filters.sort = "recent";
}

export async function loadBilling(): Promise<void> {
  const data = await api.billing();
  subscriptions.value = data.subscriptions; providers.value = data.providers;
  if (user.value) user.value.plan = data.plan;
}

export async function openNote(id: number): Promise<void> {
  const data = await api.note(id);
  selectedId.value = id; selectedData.value = data.note.data; selectedEvents.value = data.events;
}
export function closeNote(): void { selectedId.value = null; selectedData.value = null; selectedEvents.value = []; }
export async function stepNote(delta: number): Promise<void> {
  const at = notes.value.findIndex((n) => n.id === selectedId.value);
  const next = notes.value[at + delta];
  if (next) await openNote(next.id);
}
export const selectedIndex = computed(() => notes.value.findIndex((n) => n.id === selectedId.value));

export async function boot(): Promise<void> {
  try {
    const data = await api.me();
    if (!data.user) { if (!resetToken.value) view.value = "landing"; return; }
    user.value = data.user; companies.value = data.companies; view.value = "app";
    section.value = company.value ? "notes" : "company";
    if (company.value) await reload();
    await loadBilling();
  } catch {
    if (!resetToken.value) view.value = "landing";
  }
}

export async function submitAuth(payload: { name: string; email: string; password: string }): Promise<void> {
  authError.value = ""; authNotice.value = "";
  try {
    if (authMode.value === "register") await api.register(payload.name, payload.email, payload.password);
    else if (authMode.value === "login") await api.login(payload.email, payload.password);
    else if (authMode.value === "forgot") {
      await api.forgot(payload.email);
      authNotice.value = t.value.sendResetDone;
      return;
    } else {
      await api.reset(resetToken.value, payload.password);
      authNotice.value = t.value.resetDone; authMode.value = "login"; resetToken.value = "";
      history.replaceState(null, "", location.pathname);
      return;
    }
    await boot();
  } catch (err) {
    authError.value = errorText(err);
  }
}

export async function logout(): Promise<void> {
  await api.logout();
  user.value = null; companies.value = []; notes.value = []; report.value = null; closeNote(); notesLoaded.value = false;
  clearFilters(); view.value = "landing";
}

export async function saveCompany(form: FormData): Promise<void> {
  try {
    if (company.value) {
      const { company: saved } = await api.updateCompany(company.value.id, form);
      companies.value = [saved];
      toast(t.value.companySavedToast);
    } else {
      const { company: saved } = await api.createCompany(form);
      companies.value = [saved];
      section.value = "notes";
      await reload();
      toast(t.value.companyCreatedToast, "ok", t.value.importXml, () => { importRequest.value += 1; });
    }
  } catch (err) {
    toast(errorText(err), "err");
  }
}

/** Sinal para a tela de notas abrir o seletor de arquivos (CTA de toasts e estados vazios). */
export const importRequest = ref(0);

const importReasons = (): Record<string, string> => ({
  duplicate: t.value.duplicate, "duplicate-event": t.value.duplicateEvent, "plan-limit": t.value.planLimit,
  "chave-dv": t.value.chaveDv, "xml-entities": t.value.xmlEntities, "xml-too-large": t.value.xmlTooLarge,
});

export async function importFiles(files: File[]): Promise<void> {
  if (!files.length || !company.value) return;
  importing.value = true;
  try {
    const { results } = await api.importFiles(company.value.id, files);
    const reasons = importReasons();
    const okResults = results.filter((r) => r.ok);
    for (const r of results.filter((x) => !x.ok)) toast(`${r.filename}: ${reasons[r.error ?? ""] ?? t.value.invalidXml}`, "err");
    await reload();
    section.value = "notes";
    const firstId = okResults.find((r) => r.noteId)?.noteId;
    if (okResults.length === 1 && okResults[0]) {
      const r = okResults[0];
      const what = r.restored ? t.value.importedRestored : r.kind === "event" ? t.value.eventApplied : t.value.importedOk;
      toast(`${r.filename}: ${what}`, "ok", firstId ? t.value.viewNote : undefined, firstId ? () => { void openNote(firstId); } : undefined);
    } else if (okResults.length > 1) {
      toast(fill(t.value.batchDone, { ok: okResults.length, all: results.length }), "ok",
        firstId ? t.value.batchNext : undefined, firstId ? () => { void openNote(firstId); } : undefined);
    }
  } catch (err) {
    toast(errorText(err), "err");
  } finally {
    importing.value = false;
  }
}

export async function archiveSelected(): Promise<void> {
  const id = selectedId.value;
  if (!id) return;
  await api.archiveNote(id);
  closeNote();
  await reload();
  toast(t.value.archivedToast, "ok", t.value.undo, () => {
    void api.restoreNote(id).then(async () => { await reload(); toast(t.value.restoredToast, "ok", t.value.viewNote, () => { void openNote(id); }); });
  });
}

export function exportUrl(format: string, kind: string): string {
  if (!company.value) return "#";
  const p = filterParams();
  p.set("format", format); p.set("kind", kind);
  return `/api/companies/${company.value.id}/export?${p.toString()}`;
}
export function download(url: string): void {
  const a = document.createElement("a");
  a.href = url; a.download = "";
  document.body.appendChild(a); a.click(); a.remove();
}
export function exportFile(format: string, kind: string): void {
  download(exportUrl(format, kind));
  if (kind === "items") toast(t.value.exportedToast);
  else toast(t.value.exportedToast, "ok", t.value.exportItemsAction, () => download(exportUrl("csv", "items")));
}

export async function checkout(payload: { plan?: string; provider: string; installments: number; payNowCents?: number; subscriptionId?: number }): Promise<void> {
  try {
    const { url } = await api.checkout(payload);
    location.href = url;
  } catch (err) {
    toast(errorText(err), "err");
    await loadBilling();
  }
}

export function filterEmitter(doc: string): void {
  filters.emit = doc;
  section.value = "notes";
}

export function logoUrlOf(c: Company | null): string | null {
  return c?.hasLogo ? `/api/companies/${c.id}/logo` : null;
}
