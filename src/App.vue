<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { money } from "../shared/core";
import type { NoteData } from "../shared/core";
import { dictionaries, localeTag } from "./i18n";
import type { Locale } from "./i18n";
import { api, ApiError } from "./api";
import type { Company, NoteEvent, NoteSummary, Report, Subscription, User } from "./api";
import Landing from "./components/Landing.vue";
import AuthPanel from "./components/AuthPanel.vue";
import NoteSheet from "./components/NoteSheet.vue";
import Panels from "./components/Panels.vue";
import Picker from "./components/Picker.vue";
import { MorphIcon } from "morphicons/vue";
import CalendarField from "./components/CalendarField.vue";
import Stamp from "./components/Stamp.vue";
import Modal from "./components/Modal.vue";
import ExportModal from "./components/ExportModal.vue";
import Toasts from "./components/Toasts.vue";
import type { ToastItem } from "./components/Toasts.vue";

const locale = ref<Locale>((localStorage.getItem("kevlo-locale") as Locale) || "pt");
const t = computed(() => dictionaries[locale.value]);
const tag = computed(() => localeTag[locale.value]);
watch(locale, (v) => localStorage.setItem("kevlo-locale", v));

type View = "landing" | "auth" | "app";
type Tab = "notes" | "report" | "plans" | "company";
const view = ref<View>("landing");
const authMode = ref<"login" | "register" | "forgot" | "reset">("register");
const authError = ref("");
const authNotice = ref("");
const resetToken = ref(new URLSearchParams(location.search).get("reset") ?? "");
if (resetToken.value) { view.value = "auth"; authMode.value = "reset"; }

const user = ref<User | null>(null);
const companies = ref<Company[]>([]);
const company = computed(() => companies.value[0] ?? null);
const tab = ref<Tab>("notes");
const mobileDetail = ref(false);
const filtersOpen = ref(false);
const menuOpen = ref(false);
const importInput = ref<HTMLInputElement | null>(null);

const notes = ref<NoteSummary[]>([]);
const totals = ref({ count: 0, totalCents: 0 });
const usage = ref({ used: 0, limit: 20, plan: "free" });
const selectedId = ref<number | null>(null);
const selectedData = ref<NoteData | null>(null);
const selectedEvents = ref<NoteEvent[]>([]);
const search = ref("");
const statusFilter = ref("");
const fromDate = ref("");
const toDate = ref("");
const sort = ref("recent");
const importing = ref(false);
const report = ref<Report | null>(null);
const subscriptions = ref<Subscription[]>([]);
const providers = ref({ stripe: false, mercadopago: false });
const confirmDelete = ref(false);
const exportOpen = ref(false);
const toasts = ref<ToastItem[]>([]);
let toastId = 0;
function toast(text: string, kind: "ok" | "err" = "ok", actionLabel?: string, action?: () => void) {
  const id = ++toastId;
  toasts.value.push({ id, text, kind, actionLabel, action });
  setTimeout(() => { toasts.value = toasts.value.filter((x) => x.id !== id); }, 6000);
}
function dismissToast(id: number) { toasts.value = toasts.value.filter((x) => x.id !== id); }

const statusLabel = (s: string) => ({
  autorizada: t.value.authorized, cancelada: t.value.cancelled,
  denegada: t.value.denied, aguardando: t.value.waiting,
})[s] ?? s;
const statusOptions = computed(() => [
  { value: "", label: t.value.allStatus }, { value: "autorizada", label: t.value.authorized },
  { value: "cancelada", label: t.value.cancelled }, { value: "denegada", label: t.value.denied },
  { value: "aguardando", label: t.value.waiting },
]);
const sortOptions = computed(() => [
  { value: "recent", label: t.value.sortRecent }, { value: "oldest", label: t.value.sortOldest },
  { value: "valueDesc", label: t.value.sortValueDesc }, { value: "valueAsc", label: t.value.sortValueAsc },
  { value: "number", label: t.value.sortNumber },
]);
const localeOptions = [
  { value: "pt", label: "Português (Brasil)", flag: "/flags/br.svg", code: "PT" },
  { value: "en", label: "English", flag: "/flags/us.svg", code: "EN" },
  { value: "es", label: "Español", flag: "/flags/es.svg", code: "ES" },
];
function setLocale(v: string) { locale.value = v as Locale; }

function filterParams(): URLSearchParams {
  const p = new URLSearchParams();
  if (search.value.trim()) p.set("q", search.value.trim());
  if (statusFilter.value) p.set("status", statusFilter.value);
  if (fromDate.value) p.set("from", fromDate.value);
  if (toDate.value) p.set("to", toDate.value);
  p.set("sort", sort.value);
  return p;
}
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch([search, statusFilter, fromDate, toDate, sort], () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { void loadNotes(); void loadReport(); }, 250);
});

async function loadNotes() {
  if (!company.value) return;
  const data = await api.notes(company.value.id, filterParams());
  notes.value = data.notes;
  totals.value = data.totals;
  usage.value = data.usage;
  if (selectedId.value && !notes.value.some((n) => n.id === selectedId.value)) {
    selectedId.value = null; selectedData.value = null;
  }
  if (!selectedId.value && notes.value[0]) await openNote(notes.value[0].id, false);
}
async function loadReport() {
  if (!company.value) return;
  report.value = await api.report(company.value.id, filterParams());
}
async function loadBilling() {
  const data = await api.billing();
  subscriptions.value = data.subscriptions;
  providers.value = data.providers;
  if (user.value) user.value.plan = data.plan;
}
async function openNote(id: number, showDetail = true) {
  selectedId.value = id;
  const data = await api.note(id);
  selectedData.value = data.note.data;
  selectedEvents.value = data.events;
  if (showDetail) { mobileDetail.value = true; tab.value = "notes"; }
}
async function enterApp() {
  const data = await api.me();
  if (!data.user) { if (!resetToken.value) view.value = "landing"; return; }
  user.value = data.user;
  companies.value = data.companies;
  view.value = "app";
  tab.value = company.value ? "notes" : "company";
  if (company.value) { await loadNotes(); await loadReport(); }
  await loadBilling();
}

function errorText(err: unknown): string {
  const code = err instanceof ApiError ? err.code : "";
  const map: Record<string, string> = {
    "bad-credentials": t.value.badCredentials,
    "email-taken": t.value.emailTaken,
    "invalid-input": t.value.invalidInput,
    "smtp-not-configured": t.value.smtpMissing,
    "provider-not-configured": t.value.noProvider,
    "logo-invalid": t.value.logoInvalid,
    "logo-too-large": t.value.logoInvalid,
  };
  return map[code] ?? t.value.errorGeneric;
}

async function onAuthSubmit(payload: { name: string; email: string; password: string }) {
  authError.value = ""; authNotice.value = "";
  try {
    if (authMode.value === "register") await api.register(payload.name, payload.email, payload.password);
    else if (authMode.value === "login") await api.login(payload.email, payload.password);
    else if (authMode.value === "forgot") {
      await api.forgot(payload.email);
      authNotice.value = t.value.sendReset;
      return;
    } else {
      await api.reset(resetToken.value, payload.password);
      authNotice.value = t.value.resetDone;
      authMode.value = "login";
      history.replaceState(null, "", location.pathname);
      return;
    }
    await enterApp();
  } catch (err) {
    authError.value = errorText(err);
  }
}

async function onImport(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = "";
  if (!files.length || !company.value) return;
  importing.value = true;
  try {
    const { results } = await api.importFiles(company.value.id, files);
    const reasons: Record<string, string> = {
      duplicate: t.value.duplicate, "duplicate-event": t.value.duplicateEvent,
      "plan-limit": t.value.planLimit, "chave-dv": t.value.chaveDv,
      "xml-entities": t.value.xmlEntities, "xml-too-large": t.value.xmlTooLarge,
    };
    for (const r of results) {
      if (r.ok) {
        const noteId = r.noteId;
        toast(
          `${r.filename}: ${t.value.importedOk}${r.status ? ` · ${statusLabel(r.status) === r.status ? r.status : statusLabel(r.status)}` : ""}`,
          "ok",
          noteId ? t.value.viewImported : undefined,
          noteId ? () => { void openNote(noteId); } : undefined,
        );
      } else toast(`${r.filename}: ${reasons[r.error ?? ""] ?? t.value.invalidXml}`, "err");
    }
    await loadNotes(); await loadReport();
    const firstOk = results.find((r) => r.ok && r.noteId);
    if (firstOk?.noteId) await openNote(firstOk.noteId);
    tab.value = "notes";
  } catch (err) {
    toast(errorText(err), "err");
  } finally {
    importing.value = false;
  }
}

async function onSaveCompany(form: FormData) {
  try {
    if (company.value) {
      const { company: saved } = await api.updateCompany(company.value.id, form);
      companies.value = [saved];
    } else {
      const { company: saved } = await api.createCompany(form);
      companies.value = [saved];
      tab.value = "notes";
      await loadNotes(); await loadReport();
    }
    toast(t.value.saveCompany);
  } catch (err) {
    toast(errorText(err), "err");
  }
}

async function onCheckout(payload: { plan?: string; provider: string; installments: number; payNowCents?: number; subscriptionId?: number }) {
  try {
    const { url } = await api.checkout(payload);
    location.href = url;
  } catch (err) {
    toast(errorText(err), "err");
    await loadBilling();
  }
}

async function onDeleteNote() {
  if (!selectedId.value) return;
  await api.deleteNote(selectedId.value);
  confirmDelete.value = false;
  selectedId.value = null; selectedData.value = null;
  await loadNotes(); await loadReport();
  toast(t.value.deleted, "ok", t.value.importNotes, () => importInput.value?.click());
}

function exportUrl(format: string, kind: string): string {
  if (!company.value) return "#";
  const p = filterParams();
  p.set("format", format); p.set("kind", kind);
  return `/api/companies/${company.value.id}/export?${p.toString()}`;
}
function clearFilters() { search.value = ""; statusFilter.value = ""; fromDate.value = ""; toDate.value = ""; sort.value = "recent"; }
async function logout() {
  await api.logout();
  user.value = null; companies.value = []; notes.value = []; selectedData.value = null;
  view.value = "landing";
}
function goTab(next: Tab) {
  tab.value = next;
  if (next !== "notes") mobileDetail.value = false;
  if (next === "report") void loadReport();
  if (next === "plans") void loadBilling();
}
onMounted(async () => {
  try { await enterApp(); } catch { if (!resetToken.value) view.value = "landing"; }
});
const dayLabel = (iso: string) => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(tag.value) : "—";
const activeFilterCount = computed(() =>
  (statusFilter.value ? 1 : 0) + (fromDate.value ? 1 : 0) + (toDate.value ? 1 : 0) + (sort.value !== "recent" ? 1 : 0));
const filterChips = computed(() => {
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (statusFilter.value) chips.push({ key: "status", label: statusLabel(statusFilter.value), clear: () => { statusFilter.value = ""; } });
  if (fromDate.value) chips.push({ key: "from", label: `${t.value.from} ${dayLabel(fromDate.value)}`, clear: () => { fromDate.value = ""; } });
  if (toDate.value) chips.push({ key: "to", label: `${t.value.to} ${dayLabel(toDate.value)}`, clear: () => { toDate.value = ""; } });
  if (sort.value !== "recent") chips.push({ key: "sort", label: sortOptions.value.find((o) => o.value === sort.value)?.label ?? sort.value, clear: () => { sort.value = "recent"; } });
  return chips;
});
function downloadExport(format: string, kind: string) {
  const a = document.createElement("a");
  a.href = exportUrl(format, kind);
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function onExport(format: string, kind: string) {
  downloadExport(format, kind);
  menuOpen.value = false;
  exportOpen.value = false;
  if (kind === "notes") toast(t.value.exported, "ok", t.value.exportItemsCsv, () => downloadExport("csv", "items"));
  else toast(t.value.exported, "ok", t.value.print, () => window.print());
}
const windowPrint = () => { menuOpen.value = false; window.print(); };
</script>

<template>
  <header class="topbar">
    <button type="button" class="brand" @click="view = user ? 'app' : 'landing'">
      <span class="brand-mark" aria-hidden="true">K</span> Kevlo
    </button>
    <span v-if="view !== 'app'" class="tagline">{{ t.tagline }}</span>
    <nav v-if="view === 'app'" class="top-nav" :aria-label="t.notes">
      <button type="button" :class="{ active: tab === 'notes' }" @click="goTab('notes')">{{ t.sheet }}</button>
      <button type="button" :class="{ active: tab === 'report' }" @click="goTab('report')">{{ t.report }}</button>
      <button type="button" :class="{ active: tab === 'plans' }" @click="goTab('plans')">{{ t.plans }}</button>
      <button type="button" :class="{ active: tab === 'company' }" @click="goTab('company')">{{ t.company }}</button>
    </nav>
    <div class="top-actions">
      <Picker :model-value="locale" label="Idioma" :options="localeOptions" @update:model-value="setLocale" />
      <button v-if="user" type="button" class="logout" @click="logout">{{ t.logout }}</button>
      <button v-else-if="view === 'landing'" type="button" class="enter" @click="view = 'auth'; authMode = 'login'">{{ t.login }}</button>
    </div>
  </header>

  <Landing v-if="view === 'landing'" :t="t" :tag="tag"
    @start="view = 'auth'; authMode = 'register'"
    @plans="view = 'auth'; authMode = 'register'" />

  <AuthPanel v-else-if="view === 'auth'" :t="t" :mode="authMode" :error="authError" :notice="authNotice"
    @submit="onAuthSubmit" @mode="(m) => { authMode = m; authError = ''; authNotice = ''; }" />

  <main v-else class="app" :class="{ detail: mobileDetail && tab === 'notes', panel: tab !== 'notes' }">
    <aside class="stack" :aria-label="t.notes">
      <div class="stack-head">
        <h2>{{ t.notes }}</h2>
        <p>{{ totals.count }} {{ t.notesCount }} · {{ money(totals.totalCents, tag) }} · {{ usage.used }}/{{ usage.limit }} {{ t.usage }}</p>
      </div>
      <label v-if="company" class="import-btn">
        {{ importing ? t.importing : t.importNotes }}
        <input ref="importInput" type="file" accept=".xml,text/xml,application/xml" multiple class="sr" @change="onImport">
      </label>
      <div v-if="company" class="search-row">
        <label class="search">
          <span class="sr-label">{{ t.search }}</span>
          <input v-model="search" type="search" :placeholder="t.search">
        </label>
        <div class="filters-wrap">
          <button type="button" class="filters-btn" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
            {{ t.filters }}<span v-if="activeFilterCount" class="filters-count">{{ activeFilterCount }}</span>
            <MorphIcon :icon="filtersOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'" :size="14" :stroke-width="1.7" reduced-motion="user" aria-hidden="true" />
          </button>
          <div v-if="filtersOpen" class="filters-pop">
            <Picker v-model="statusFilter" :label="t.status" :options="statusOptions" />
            <CalendarField v-model="fromDate" :label="t.from" :locale-tag="tag" />
            <CalendarField v-model="toDate" :label="t.to" :locale-tag="tag" />
            <Picker v-model="sort" :label="t.sortBy" :options="sortOptions" />
            <button type="button" class="link" @click="clearFilters">{{ t.clearFilters }}</button>
          </div>
        </div>
      </div>
      <ul v-if="filterChips.length" class="chips">
        <li v-for="chip in filterChips" :key="chip.key">
          <button type="button" class="chip" @click="chip.clear()">{{ chip.label }} <span aria-hidden="true">×</span></button>
        </li>
      </ul>
      <ul v-if="company && notes.length" class="note-list">
        <li v-for="note in notes" :key="note.id">
          <button type="button" class="note-card" :class="{ active: note.id === selectedId }" @click="openNote(note.id)">
            <span class="note-top">
              <strong>Nº {{ note.numero }}</strong>
              <Stamp :status="note.status" :label="statusLabel(note.status)" />
            </span>
            <span class="note-name">{{ note.emitName }}</span>
            <span class="note-bottom">
              <span>{{ dayLabel(note.issuedAt) }}</span>
              <strong>{{ money(note.totalCents, tag) }}</strong>
            </span>
          </button>
        </li>
      </ul>
      <p v-if="!company" class="empty">{{ t.companyTitle }}</p>
      <div v-else-if="!notes.length" class="empty">
        <p>{{ search || statusFilter || fromDate || toDate ? t.emptyFilter : t.emptyNotes }}</p>
        <label v-if="!(search || statusFilter || fromDate || toDate)" class="import-btn empty-cta">
          {{ importing ? t.importing : t.importYours }}
          <input type="file" accept=".xml,text/xml,application/xml" multiple class="sr" @change="onImport">
        </label>
        <button v-else type="button" class="link" @click="clearFilters">{{ t.clearFilters }}</button>
      </div>
    </aside>

    <section class="document">
      <template v-if="tab === 'notes'">
        <div v-if="selectedData" class="sheet-column">
          <div class="sheet-bar">
            <button type="button" class="back-btn" @click="mobileDetail = false">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
              {{ t.back }}
            </button>
            <div class="menu-wrap">
              <button type="button" class="menu-btn" :aria-label="t.actions" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
              </button>
              <div v-if="menuOpen" class="menu-pop" role="menu" :aria-label="t.actions">
                <button type="button" role="menuitem" @click="menuOpen = false; exportOpen = true">{{ t.exportMenu }}</button>
                <button type="button" role="menuitem" @click="windowPrint">{{ t.print }}</button>
                <button type="button" role="menuitem" class="danger" @click="menuOpen = false; confirmDelete = true">{{ t.deleteNote }}</button>
              </div>
            </div>
          </div>
          <NoteSheet :data="selectedData" :events="selectedEvents" :t="t" :tag="tag"
            :company-name="company?.name ?? ''"
            :logo-url="company?.hasLogo ? `/api/companies/${company.id}/logo` : null"
            :status-label="statusLabel(selectedData.status)" />
        </div>
        <div v-else class="empty-doc">
          <p>{{ t.selectNote }}</p>
          <button v-if="company" type="button" class="import-btn empty-doc-cta" @click="importInput?.click()">{{ t.importXml }}</button>
        </div>
      </template>
      <div v-else class="sheet-column">
        <Panels :t="t" :tag="tag" :tab="tab" :report="report" :plan="user?.plan ?? 'free'"
          :subscriptions="subscriptions" :providers="providers" :company="company"
          :status-label="statusLabel" @checkout="onCheckout" @save-company="onSaveCompany" />
      </div>
    </section>

    <nav class="bottom-bar">
      <button type="button" :class="{ active: tab === 'notes' && !mobileDetail }" @click="goTab('notes'); mobileDetail = false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>{{ t.notes }}</button>
      <button type="button" :class="{ active: tab === 'report' }" @click="goTab('report')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>{{ t.report }}</button>
      <button type="button" :class="{ active: tab === 'plans' }" @click="goTab('plans')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>{{ t.plans }}</button>
      <button type="button" :class="{ active: tab === 'company' }" @click="goTab('company')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3"/></svg>{{ t.company }}</button>
    </nav>
    <div v-if="filtersOpen || menuOpen" class="pop-backdrop" @click="filtersOpen = false; menuOpen = false" />
  </main>

  <ExportModal v-if="exportOpen" :t="t" @pick="onExport" @close="exportOpen = false" />
  <Modal v-if="confirmDelete" :title="t.deleteConfirmTitle" :body="t.deleteConfirmBody"
    :cancel-label="t.cancel" :confirm-label="t.confirmDelete"
    @cancel="confirmDelete = false" @confirm="onDeleteNote" />
  <Toasts :items="toasts" @dismiss="dismissToast" />
</template>

<style scoped>
.topbar {
  display: flex; align-items: center; gap: 18px; padding: 8px 20px; min-height: 48px;
  background: #3D1454; color: #F8F7FA; border-bottom: 3px solid #FF7A9E; position: relative; z-index: 60;
}
.brand { white-space: nowrap; border: 0; background: none; font: inherit; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; color: inherit; cursor: pointer; padding: 4px; min-height: 32px; display: inline-flex; align-items: center; gap: 8px; }
.brand-mark { width: 24px; height: 24px; background: #FF7A9E; color: #270B38; font-weight: 700; display: grid; place-items: center; font-size: 13px; border-radius: 5px; box-shadow: inset 0 -2px 0 #FF7A9E; }
.tagline { color: #D8C6E8; font-size: 13px; }
.top-nav { display: flex; gap: 2px; }
.top-nav button {
  min-height: 36px; border: 0; background: transparent; padding: 6px 12px;
  font: inherit; font-size: 13px; font-weight: 500; color: #D8C6E8; cursor: pointer;
}
.top-nav button:hover { color: #F8F7FA; }
.top-nav button.active { color: #F8F7FA; font-weight: 700; box-shadow: inset 0 -2px 0 #FF7A9E; }
.top-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.top-actions :deep(.picker-label) { display: none; }
.logout, .enter {
  min-height: 32px; padding: 0 14px; border-radius: 6px; font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
  border: 1px solid rgba(248,247,250,.55); background: transparent; color: #F8F7FA;
}
.logout:hover, .enter:hover { background: rgba(255,255,255,.12); }
.app {
  display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 0;
  min-height: calc(100dvh - 48px); background: #ECE9EF; color: #17121D;
}
.stack {
  border-right: 1px solid #E3E6EA; padding: 18px 16px 32px; display: grid; gap: 12px;
  align-content: start; max-height: calc(100dvh - 48px); overflow-y: auto; background: #FFFFFF;
}
.stack-head h2 { margin: 0; font-size: 17px; font-weight: 600; }
.stack-head p { margin: 4px 0 0; color: #5F6B7A; font-size: 12px; font-variant-numeric: tabular-nums; }
.import-btn {
  display: flex; align-items: center; justify-content: center; min-height: 40px; padding: 0 16px; font-size: 14px;
  background: #FF7A9E; color: #270B38; border-radius: 8px; font-weight: 700; cursor: pointer; text-align: center;
}
.import-btn:hover { background: #FF93B0; }
.search-row { display: flex; gap: 8px; align-items: start; }
.search { flex: 1; min-width: 0; }
.search input {
  width: 100%; min-height: 36px; padding: 0 12px; border: 1px solid #D0D5DD; border-radius: 6px;
  font: inherit; font-size: 13px; background: #FFFFFF; color: #1A1D21; box-sizing: border-box;
}
.search input:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; }
.sr, .sr-label { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.filters-wrap { position: relative; flex: none; z-index: 70; }
.filters-btn {
  min-height: 36px; padding: 0 12px; display: inline-flex; align-items: center; gap: 6px;
  background: #FFFFFF; border: 1px solid #D0D5DD; border-radius: 6px; color: #1A1D21;
  font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
}
.filters-btn:hover { background: #F2F4F7; }
.filters-count {
  min-width: 18px; height: 18px; padding: 0 5px; display: inline-grid; place-items: center;
  background: #4C2A73; color: #fff; border-radius: 6px; font-size: 11px; font-weight: 600;
}
.filters-pop {
  position: absolute; top: calc(100% + 6px); right: 0; z-index: 70; width: 264px;
  display: grid; gap: 12px; padding: 14px; background: #FFFFFF;
  border: 1px solid #D0D5DD; border-radius: 6px; box-shadow: 0 4px 12px rgb(26 29 33 / .10);
}
.link { border: 0; background: none; color: #4C2A73; font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; justify-self: start; padding: 6px 2px; min-height: 32px; text-decoration: underline; text-underline-offset: 3px; }
.chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.chip {
  min-height: 28px; padding: 0 10px; border: 1px solid #D0D5DD; border-radius: 6px; background: #F7F8FA;
  font: inherit; font-size: 12px; font-weight: 500; color: #1A1D21; cursor: pointer;
}
.chip:hover { background: #F2F4F7; }
.note-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; border-top: 1px solid #E3E6EA; }
.note-card {
  width: 100%; text-align: left; background: #FFFFFF; border: 0; border-bottom: 1px solid #E3E6EA;
  border-radius: 0; padding: 10px 8px; font: inherit; color: #1A1D21; cursor: pointer;
  display: grid; gap: 3px; box-sizing: border-box;
}
.note-card:hover { background: #FAFBFC; }
.note-card.active { background: #F3EAF7; box-shadow: inset 3px 0 0 #FF7A9E; }
.note-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 13px; }
.note-top :deep(.stamp) { font-size: 11px; }
.note-name { font-weight: 600; font-size: 13px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.note-bottom { display: flex; justify-content: space-between; font-size: 12px; color: #5F6B7A; font-variant-numeric: tabular-nums; }
.note-bottom strong { color: #1A1D21; font-size: 13px; }
.empty { color: #5F6B7A; line-height: 1.55; font-size: 13px; padding: 24px 8px; display: grid; gap: 14px; justify-items: start; }
.empty p { margin: 0; }
.empty-cta { justify-self: stretch; }
.document { padding: 20px 24px 48px; min-width: 0; max-height: calc(100dvh - 48px); overflow-y: auto; }
.sheet-column { max-width: 820px; margin: 0 auto; }
.sheet-bar { display: flex; align-items: center; justify-content: space-between; min-height: 36px; margin-bottom: 8px; }
.back-btn {
  display: none; align-items: center; gap: 4px; min-height: 36px; padding: 0 10px 0 4px;
  border: 0; background: none; font: inherit; font-size: 13px; font-weight: 500; color: #1A1D21; cursor: pointer;
}
.menu-wrap { position: relative; margin-left: auto; z-index: 70; }
.menu-btn {
  width: 36px; height: 36px; display: grid; place-items: center; border: 1px solid #D0D5DD;
  border-radius: 6px; background: #FFFFFF; color: #1A1D21; cursor: pointer;
}
.menu-btn:hover { background: #F2F4F7; }
.menu-pop {
  position: absolute; top: calc(100% + 6px); right: 0; z-index: 70; width: 248px; padding: 4px;
  display: grid; background: #FFFFFF; border: 1px solid #D0D5DD; border-radius: 6px;
  box-shadow: 0 4px 12px rgb(26 29 33 / .10);
}
.menu-pop a, .menu-pop button {
  min-height: 36px; display: flex; align-items: center; padding: 0 12px; border: 0; border-radius: 4px;
  background: none; color: #1A1D21; font: inherit; font-size: 13px; font-weight: 500;
  text-decoration: none; cursor: pointer; text-align: left;
}
.menu-pop a:hover, .menu-pop button:hover { background: #F2F4F7; }
.menu-pop .danger { color: #B42318; border-top: 1px solid #E3E6EA; border-radius: 0 0 4px 4px; margin-top: 4px; }
.empty-doc { color: #5F6B7A; font-size: 13px; padding: 40px 0; text-align: center; display: grid; gap: 16px; justify-items: center; }
.empty-doc p { margin: 0; }
.empty-doc-cta { min-width: 200px; }
.bottom-bar { display: none; }
.pop-backdrop { position: fixed; inset: 0; z-index: 65; }
.filters-pop, .menu-pop { z-index: 70; }
@media (max-width: 760px) {
  .tagline, .top-nav { display: none; }
  .enter, .logout { padding: 0 10px; }
  .topbar { padding: 8px 12px; gap: 8px; }
  .app { grid-template-columns: minmax(0, 1fr); padding-bottom: 68px; }
  .stack { border-right: 0; max-height: none; overflow: visible; padding: 16px 14px 24px; }
  .document { display: none; padding: 12px 12px 24px; max-height: none; overflow: visible; }
  .app.detail .stack, .app.panel .stack { display: none; }
  .app.detail .document, .app.panel .document { display: block; }
  .back-btn { display: inline-flex; }
  .filters-pop { width: min(264px, calc(100vw - 28px)); }
  .bottom-bar {
    display: grid; grid-template-columns: repeat(4, 1fr); position: fixed; left: 0; right: 0; bottom: 0;
    z-index: 80; background: #FFFFFF; border-top: 1px solid #E3E6EA; padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
  }
  .bottom-bar button {
    min-height: 52px; border: 0; background: none; color: #5F6B7A; font: inherit;
    font-size: 11px; font-weight: 500; cursor: pointer; padding: 4px 2px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  }
  .bottom-bar button.active { color: #5B2A86; font-weight: 700; box-shadow: inset 0 2px 0 #FF7A9E; }
}
@media print {
  .topbar, .stack, .bottom-bar, .sheet-bar { display: none !important; }
  .app { display: block; background: #fff; }
  .document { display: block !important; padding: 0; max-height: none; overflow: visible; }
  .sheet-column { max-width: none; }
}
</style>
