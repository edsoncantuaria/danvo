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
      <span class="brand-mark" aria-hidden="true">▤</span> Kevlo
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
      <button type="button" :class="{ active: drawerOpen }" @click="drawerOpen = !drawerOpen; tab = 'notes'">▤ {{ t.notes }}</button>
      <button type="button" :class="{ active: tab === 'notes' && !drawerOpen }" @click="goTab('notes'); drawerOpen = false">▦ {{ t.sheet }}</button>
      <button type="button" :class="{ active: tab === 'report' }" @click="goTab('report')">∑ {{ t.report }}</button>
      <button type="button" :class="{ active: tab === 'plans' }" @click="goTab('plans')">◈ {{ t.plans }}</button>
      <button type="button" :class="{ active: tab === 'company' }" @click="goTab('company')">⬢ {{ t.company }}</button>
    </nav>
  </main>

  <Modal v-if="confirmDelete" :title="t.deleteConfirmTitle" :body="t.deleteConfirmBody"
    :cancel-label="t.cancel" :confirm-label="t.confirmDelete"
    @cancel="confirmDelete = false" @confirm="onDeleteNote" />
  <Toasts :items="toasts" />
</template>


<style scoped>
.topbar {
  display: flex; align-items: center; gap: 18px; padding: 8px 20px; min-height: 57px;
  background: #ECE9EF; color: #17121D; border-bottom: 1px solid #DCD3E8; position: relative; z-index: 60;
}
.topbar.dark { background: #270B38; color: #F8F7FA; border-bottom-color: #3D1454; }
.brand { white-space: nowrap; border: 0; background: none; font: inherit; font-size: 22px; font-weight: 800; color: inherit; cursor: pointer; padding: 8px 4px; min-height: 44px; }
.brand-mark { color: #FF7A9E; }
.tagline { color: #554A63; font-size: 14px; }
.dark .tagline { color: #C9B4E4; }
.top-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
.top-actions :deep(.picker-label) { display: none; }
.logout, .enter {
  min-height: 42px; padding: 0 16px; border-radius: 7px; font: inherit; font-weight: 700; cursor: pointer;
  border: 1.5px solid #5B2A86; background: none; color: #5B2A86;
}
.dark .enter { border-color: #FF7A9E; color: #FF7A9E; }
.app {
  display: grid; grid-template-columns: 330px minmax(0, 1fr) 290px; gap: 0;
  min-height: calc(100dvh - 57px); background: #ECE9EF; color: #17121D;
}
.stack {
  border-right: 1px solid #DCD3E8; padding: 18px 16px 96px; display: grid; gap: 12px;
  align-content: start; max-height: calc(100dvh - 57px); overflow-y: auto; background: #E4DFEC;
}
.stack-head h2 { margin: 0; font-size: 20px; }
.stack-head p { margin: 4px 0 0; color: #554A63; font-size: 13px; font-variant-numeric: tabular-nums; }
.usage { font-weight: 700; color: #5B2A86 !important; }
.import-btn {
  display: flex; align-items: center; justify-content: center; min-height: 50px; padding: 0 16px;
  background: #5B2A86; color: #fff; border-radius: 8px; font-weight: 750; cursor: pointer; text-align: center;
}
.import-btn:hover { background: #3D1454; }
.hint { margin: 0; font-size: 12px; color: #554A63; line-height: 1.45; }
.search input {
  width: 100%; min-height: 44px; padding: 0 14px; border: 1px solid #CFC8DA; border-radius: 7px;
  font: inherit; font-size: 14px; background: #F8F7FA; color: #17121D; box-sizing: border-box;
}
.search input:focus-visible { outline: 2px solid #FF7A9E; outline-offset: 1px; }
.sr, .sr-label { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.note-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.note-card {
  width: 100%; text-align: left; background: #F8F7FA; border: 1px solid #CFC8DA;
  border-radius: 3px 10px 10px 3px; padding: 12px 14px 12px 24px; position: relative;
  font: inherit; color: #17121D; cursor: pointer; display: grid; gap: 4px; box-sizing: border-box;
}
.note-card::before {
  content: ""; position: absolute; left: 7px; top: 8px; bottom: 8px; width: 7px;
  background-image: radial-gradient(circle, #E4DFEC 2.8px, transparent 3.2px);
  background-size: 7px 15px; background-repeat: repeat-y; border-right: 1px dashed #CFC8DA;
}
.note-card:hover { border-color: #8E6FB8; }
.note-card.active { border-color: #5B2A86; box-shadow: inset 4px 0 0 #FF7A9E; }
.note-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.note-top :deep(.stamp) { font-size: 10px; padding: 2px 7px; border-width: 1.5px; }
.note-name { font-weight: 700; font-size: 14px; line-height: 1.3; }
.note-sub { font-size: 12px; color: #554A63; line-height: 1.4; }
.note-bottom { display: flex; justify-content: space-between; font-size: 13px; color: #554A63; font-variant-numeric: tabular-nums; }
.note-bottom strong { color: #3D1454; }
.empty { color: #554A63; line-height: 1.55; font-size: 14px; padding: 16px; border: 1.5px dashed #8E6FB8; border-radius: 10px; background: #F8F7FA; }
.document { padding: 22px; min-width: 0; max-height: calc(100dvh - 57px); overflow-y: auto; }
.empty-doc { color: #554A63; font-size: 16px; padding: 40px 0; text-align: center; }
.inspector {
  border-left: 1px solid #DCD3E8; padding: 18px 16px 96px; display: grid; gap: 18px;
  align-content: start; max-height: calc(100dvh - 57px); overflow-y: auto; background: #F1EDF5;
}
.tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.tabs button {
  min-height: 42px; border: 1px solid #CFC8DA; background: #F8F7FA; border-radius: 7px;
  font: inherit; font-weight: 650; font-size: 13px; color: #3A3542; cursor: pointer;
}
.tabs button.active { background: #3D1454; color: #F8F7FA; border-color: #3D1454; }
.filters { display: grid; gap: 12px; }
.link { border: 0; background: none; color: #5B2A86; font: inherit; font-weight: 650; cursor: pointer; justify-self: start; padding: 8px 4px; min-height: 40px; text-decoration: underline; text-underline-offset: 3px; }
.period { padding: 16px; background: #270B38; color: #F8F7FA; border-radius: 10px; display: grid; gap: 3px; }
.period p { margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: .1em; color: #FF7A9E; font-weight: 700; }
.period strong { font-size: 26px; font-variant-numeric: tabular-nums; }
.period span { color: #C9B4E4; font-size: 13px; }
.exports { display: grid; gap: 8px; }
.exports a, .exports button {
  min-height: 42px; display: flex; align-items: center; padding: 0 14px; border-radius: 7px;
  border: 1px solid #CFC8DA; background: #F8F7FA; color: #3D1454; font: inherit; font-weight: 650;
  font-size: 13px; text-decoration: none; cursor: pointer; text-align: left;
}
.exports a:hover, .exports button:hover { border-color: #5B2A86; }
.exports .danger-link { color: #A4133C; }
.bottom-bar { display: none; }
@media (max-width: 1180px) {
  .app { grid-template-columns: 300px minmax(0, 1fr); }
  .inspector { grid-column: 1 / -1; border-left: 0; border-top: 1px solid #DCD3E8; max-height: none; }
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
    border-right: 0; border-top: 3px solid #5B2A86; border-radius: 16px 16px 0 0;
    transform: translateY(calc(100% + 80px)); transition: transform .25s ease-out;
    box-shadow: 0 -14px 36px rgb(39 11 56 / .3); padding-bottom: 24px;
  }
  .stack.open { transform: translateY(0); }
  .document { padding: 14px 12px; }
  .inspector { padding: 16px 12px 24px; }
  .bottom-bar {
    display: grid; grid-template-columns: repeat(5, 1fr); position: fixed; left: 0; right: 0; bottom: 0;
    z-index: 80; background: #270B38; padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
  }
  .bottom-bar button {
    min-height: 52px; border: 0; background: none; color: #C9B4E4; font: inherit;
    font-size: 11px; font-weight: 650; cursor: pointer; border-radius: 8px; padding: 4px 2px;
  }
  .bottom-bar button.active { background: #3D1454; color: #FF7A9E; }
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