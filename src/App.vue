<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { formatDoc, money } from "../shared/core";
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
import CalendarField from "./components/CalendarField.vue";
import Stamp from "./components/Stamp.vue";
import Modal from "./components/Modal.vue";
import Toasts from "./components/Toasts.vue";
import InfoTip from "./components/InfoTip.vue";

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
const drawerOpen = ref(false);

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
const toasts = ref<{ id: number; text: string; kind: "ok" | "err" }[]>([]);
let toastId = 0;
function toast(text: string, kind: "ok" | "err" = "ok") {
  const id = ++toastId;
  toasts.value.push({ id, text, kind });
  setTimeout(() => { toasts.value = toasts.value.filter((x) => x.id !== id); }, 4200);
}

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
  { value: "pt", label: "Português" }, { value: "en", label: "English" }, { value: "es", label: "Español" },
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
async function openNote(id: number, closeDrawer = true) {
  selectedId.value = id;
  const data = await api.note(id);
  selectedData.value = data.note.data;
  selectedEvents.value = data.events;
  if (closeDrawer) drawerOpen.value = false;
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
      if (r.ok) toast(`${r.filename}: ${t.value.importedOk}${r.status ? ` · ${statusLabel(r.status) === r.status ? r.status : statusLabel(r.status)}` : ""}`);
      else toast(`${r.filename}: ${reasons[r.error ?? ""] ?? t.value.invalidXml}`, "err");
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
  toast(t.value.deleteNote);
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
  drawerOpen.value = next === "notes" ? drawerOpen.value : false;
  if (next === "report") void loadReport();
  if (next === "plans") void loadBilling();
}
onMounted(async () => {
  try { await enterApp(); } catch { if (!resetToken.value) view.value = "landing"; }
});
const windowPrint = () => window.print();
const dayLabel = (iso: string) => iso ? new Date(iso).toLocaleDateString(tag.value) : "—";
</script>

<template>
  <header class="topbar" :class="{ dark: view !== 'app' }">
    <button type="button" class="brand" @click="view = user ? 'app' : 'landing'">
      <span class="brand-mark" aria-hidden="true">K</span> Kevlo
    </button>
    <span class="tagline">{{ t.tagline }}</span>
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

  <main v-else class="app">
    <aside class="stack" :class="{ open: drawerOpen }" :aria-label="t.notes">
      <div class="stack-head">
        <h2>{{ t.notes }}</h2>
        <p>{{ totals.count }} {{ t.notesCount }} · {{ money(totals.totalCents, tag) }}</p>
        <p class="usage">{{ usage.used }}/{{ usage.limit }} {{ t.usage }}</p>
      </div>
      <label v-if="company" class="import-btn">
        {{ importing ? t.importing : t.importNotes }}
        <input type="file" accept=".xml,text/xml,application/xml" multiple class="sr" @change="onImport">
      </label>
      <p v-if="company" class="hint">{{ t.importHint }} <InfoTip :text="t.infoImport" :label="t.importNotes" /></p>
      <label v-if="company" class="search">
        <span class="sr-label">{{ t.search }}</span>
        <input v-model="search" type="search" :placeholder="t.search">
      </label>
      <ul v-if="company" class="note-list">
        <li v-for="note in notes" :key="note.id">
          <button type="button" class="note-card" :class="{ active: note.id === selectedId }" @click="openNote(note.id); tab = 'notes'">
            <span class="note-top">
              <strong>Nº {{ note.numero }}</strong>
              <Stamp :status="note.status" :label="statusLabel(note.status)" />
            </span>
            <span class="note-name">{{ note.emitName }}</span>
            <span class="note-sub">{{ formatDoc(note.emitDoc) }} → {{ note.destName }}</span>
            <span class="note-bottom">
              <span>{{ dayLabel(note.issuedAt) }}</span>
              <strong>{{ money(note.totalCents, tag) }}</strong>
            </span>
          </button>
        </li>
      </ul>
      <p v-if="!company" class="empty">{{ t.companyTitle }}</p>
      <p v-else-if="!notes.length" class="empty">{{ search || statusFilter || fromDate || toDate ? t.emptyFilter : t.emptyNotes }}</p>
    </aside>

    <section class="document">
      <template v-if="tab === 'notes'">
        <NoteSheet v-if="selectedData" :data="selectedData" :events="selectedEvents" :t="t" :tag="tag"
          :company-name="company?.name ?? ''"
          :logo-url="company?.hasLogo ? `/api/companies/${company.id}/logo` : null"
          :status-label="statusLabel(selectedData.status)" />
        <p v-else class="empty-doc">{{ t.selectNote }}</p>
      </template>
      <Panels v-else :t="t" :tag="tag" :tab="tab" :report="report" :plan="user?.plan ?? 'free'"
        :subscriptions="subscriptions" :providers="providers" :company="company"
        :status-label="statusLabel" @checkout="onCheckout" @save-company="onSaveCompany" />
    </section>

    <aside class="inspector" :aria-label="t.report">
      <nav class="tabs">
        <button type="button" :class="{ active: tab === 'notes' }" @click="goTab('notes')">{{ t.sheet }}</button>
        <button type="button" :class="{ active: tab === 'report' }" @click="goTab('report')">{{ t.report }}</button>
        <button type="button" :class="{ active: tab === 'plans' }" @click="goTab('plans')">{{ t.plans }}</button>
        <button type="button" :class="{ active: tab === 'company' }" @click="goTab('company')">{{ t.company }}</button>
      </nav>
      <div class="filters">
        <Picker v-model="statusFilter" :label="t.status" :options="statusOptions" />
        <CalendarField v-model="fromDate" :label="t.from" :locale-tag="tag" />
        <CalendarField v-model="toDate" :label="t.to" :locale-tag="tag" />
        <Picker v-model="sort" :label="t.sortRecent" :options="sortOptions" />
        <button type="button" class="link" @click="clearFilters">{{ t.clearFilters }}</button>
      </div>
      <div class="period">
        <p>{{ t.periodTotal }}</p>
        <strong>{{ money(totals.totalCents, tag) }}</strong>
        <span>{{ totals.count }} {{ t.notesCount }}</span>
      </div>
      <div class="exports">
        <a :href="exportUrl('csv', 'notes')" download>{{ t.exportCsv }}</a>
        <a :href="exportUrl('json', 'notes')" download>{{ t.exportJson }}</a>
        <a :href="exportUrl('csv', 'items')" download>{{ t.exportItemsCsv }}</a>
        <a :href="exportUrl('json', 'items')" download>{{ t.exportItemsJson }}</a>
        <button v-if="selectedData" type="button" @click="windowPrint">{{ t.print }}</button>
        <button v-if="selectedData" type="button" class="danger-link" @click="confirmDelete = true">{{ t.deleteNote }}</button>
      </div>
    </aside>

    <nav class="bottom-bar">
      <button type="button" :class="{ active: drawerOpen }" @click="drawerOpen = !drawerOpen; tab = 'notes'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>{{ t.notes }}</button>
      <button type="button" :class="{ active: tab === 'notes' && !drawerOpen }" @click="goTab('notes'); drawerOpen = false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/></svg>{{ t.sheet }}</button>
      <button type="button" :class="{ active: tab === 'report' }" @click="goTab('report')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>{{ t.report }}</button>
      <button type="button" :class="{ active: tab === 'plans' }" @click="goTab('plans')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg>{{ t.plans }}</button>
      <button type="button" :class="{ active: tab === 'company' }" @click="goTab('company')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M2 21h20M8 8h3M8 12h3M8 16h3"/></svg>{{ t.company }}</button>
    </nav>
  </main>

  <Modal v-if="confirmDelete" :title="t.deleteConfirmTitle" :body="t.deleteConfirmBody"
    :cancel-label="t.cancel" :confirm-label="t.confirmDelete"
    @cancel="confirmDelete = false" @confirm="onDeleteNote" />
  <Toasts :items="toasts" />
</template>


<style scoped>
.topbar {
  display: flex; align-items: center; gap: 14px; padding: 8px 20px; min-height: 48px;
  background: #FFFFFF; color: #1A1D21; border-bottom: 1px solid #E3E6EA; position: relative; z-index: 60;
}

.brand { white-space: nowrap; border: 0; background: none; font: inherit; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; color: inherit; cursor: pointer; padding: 4px; min-height: 32px; display: inline-flex; align-items: center; gap: 8px; }
.brand-mark { width: 24px; height: 24px; background: #4C2A73; color: #fff; display: grid; place-items: center; font-size: 13px; border-radius: 5px; }
.tagline { color: #5F6B7A; font-size: 13px; }

.top-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.top-actions :deep(.picker-label) { display: none; }
.logout, .enter {
  min-height: 32px; padding: 0 14px; border-radius: 6px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer;
  border: 1px solid #D0D5DD; background: #FFFFFF; color: #1A1D21; font-weight: 500;
}
.logout:hover, .enter:hover { background: #F2F4F7; }
.app {
  display: grid; grid-template-columns: 330px minmax(0, 1fr) 290px; gap: 0;
  min-height: calc(100dvh - 48px); background: #F7F8FA; color: #1A1D21;
}
.stack {
  border-right: 1px solid #E3E6EA; padding: 16px 14px 80px; display: grid; gap: 10px;
  align-content: start; max-height: calc(100dvh - 48px); overflow-y: auto; background: #FFFFFF;
}
.stack-head h2 { margin: 0; font-size: 13px; font-weight: 600; }
.stack-head p { margin: 4px 0 0; color: #5F6B7A; font-size: 13px; font-variant-numeric: tabular-nums; }
.usage { font-weight: 500; color: #5F6B7A !important; }
.import-btn {
  display: flex; align-items: center; justify-content: center; min-height: 32px; padding: 0 16px; font-size: 13px;
  background: #4C2A73; color: #fff; border-radius: 6px; font-weight: 600; cursor: pointer; text-align: center;
}
.import-btn:hover { background: #3A1F5C; }
.hint { margin: 0; font-size: 12px; color: #5F6B7A; line-height: 1.45; }
.search input {
  width: 100%; min-height: 32px; padding: 0 12px; border: 1px solid #D0D5DD; border-radius: 6px;
  font: inherit; font-size: 13px; background: #FFFFFF; color: #1A1D21; box-sizing: border-box;
}
.search input:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; }
.sr, .sr-label { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.note-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; border-top: 1px solid #E3E6EA; }
.note-card {
  width: 100%; text-align: left; background: #FFFFFF; border: 0; border-bottom: 1px solid #E3E6EA;
  border-radius: 0; padding: 10px 8px; position: relative;
  font: inherit; color: #1A1D21; cursor: pointer; display: grid; gap: 4px; box-sizing: border-box;
}
.note-card:hover { background: #FAFBFC; }
.note-card.active { background: #F2F4F7; box-shadow: inset 2px 0 0 #4C2A73; }
.note-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.note-top :deep(.stamp) { font-size: 11px; }
.note-name { font-weight: 600; font-size: 13px; line-height: 1.3; }
.note-sub { font-size: 12px; color: #5F6B7A; line-height: 1.4; }
.note-bottom { display: flex; justify-content: space-between; font-size: 13px; color: #5F6B7A; font-variant-numeric: tabular-nums; }
.note-bottom strong { color: #1A1D21; }
.empty { color: #5F6B7A; line-height: 1.55; font-size: 13px; padding: 16px 8px; }
.document { padding: 20px 24px 80px; min-width: 0; max-height: calc(100dvh - 48px); overflow-y: auto; }
.empty-doc { color: #5F6B7A; font-size: 13px; padding: 40px 0; text-align: center; }
.inspector {
  border-left: 1px solid #E3E6EA; padding: 16px 14px 80px; display: grid; gap: 16px;
  align-content: start; max-height: calc(100dvh - 48px); overflow-y: auto; background: #FFFFFF;
}
.tabs { display: flex; flex-wrap: wrap; gap: 0; border-bottom: 1px solid #E3E6EA; }
.tabs button {
  min-height: 32px; border: 0; background: transparent; border-radius: 0; padding: 6px 10px;
  font: inherit; font-weight: 500; font-size: 13px; color: #5F6B7A; cursor: pointer;
}
.tabs button:hover { color: #1A1D21; }
.tabs button.active { color: #1A1D21; font-weight: 600; box-shadow: inset 0 -2px 0 #4C2A73; }
.filters { display: grid; gap: 12px; }
.link { border: 0; background: none; color: #4C2A73; font: inherit; font-weight: 500; cursor: pointer; justify-self: start; padding: 6px 2px; min-height: 32px; text-decoration: underline; text-underline-offset: 3px; }
.period { padding: 12px 0 0; color: #1A1D21; border-top: 1px solid #E3E6EA; display: grid; gap: 3px; }
.period p { margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #5F6B7A; font-weight: 600; }
.period strong { font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; }
.period span { color: #5F6B7A; font-size: 13px; }
.exports { display: grid; gap: 8px; }
.exports a, .exports button {
  min-height: 32px; display: flex; align-items: center; padding: 0 12px; border-radius: 6px;
  border: 1px solid #D0D5DD; background: #FFFFFF; color: #1A1D21; font: inherit; font-weight: 500;
  font-size: 13px; text-decoration: none; cursor: pointer; text-align: left;
}
.exports a:hover, .exports button:hover { background: #F2F4F7; }
.exports .danger-link { color: #B42318; }
.bottom-bar { display: none; }
@media (max-width: 1180px) {
  .app { grid-template-columns: 300px minmax(0, 1fr); }
  .inspector { grid-column: 1 / -1; border-left: 0; border-top: 1px solid #E3E6EA; max-height: none; }
  .document { max-height: none; }
  .stack { max-height: none; }
}
@media (max-width: 760px) {
  .tagline { display: none; }
  .enter, .logout { padding: 0 10px; font-size: 13px; }
  .topbar { padding: 8px 12px; gap: 8px; }
  .app { grid-template-columns: minmax(0, 1fr); padding-bottom: 76px; }
  .stack {
    position: fixed; left: 0; right: 0; bottom: 64px; z-index: 70; max-height: 72dvh;
    border-right: 0; border-top: 1px solid #E3E6EA; border-radius: 6px 6px 0 0; background: #FFFFFF;
    transform: translateY(calc(100% + 80px)); transition: transform .25s ease-out;
    box-shadow: 0 -4px 16px rgb(26 29 33 / .12); padding-bottom: 24px;
  }
  .stack.open { transform: translateY(0); }
  .document { padding: 14px 12px; }
  .inspector { padding: 16px 12px 24px; }
  .bottom-bar {
    display: grid; grid-template-columns: repeat(5, 1fr); position: fixed; left: 0; right: 0; bottom: 0;
    z-index: 80; background: #FFFFFF; border-top: 1px solid #E3E6EA; padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
  }
  .bottom-bar button {
    min-height: 52px; border: 0; background: none; color: #5F6B7A; font: inherit;
    font-size: 11px; font-weight: 500; cursor: pointer; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  }
  .bottom-bar button.active { color: #4C2A73; font-weight: 600; box-shadow: inset 0 2px 0 #4C2A73; }
}
@media (prefers-reduced-motion: reduce) {
  .stack { transition: none; }
}
@media print {
  .topbar, .stack, .inspector, .bottom-bar { display: none !important; }
  .app { display: block; background: #fff; }
  .document { padding: 0; max-height: none; overflow: visible; }
}
</style>