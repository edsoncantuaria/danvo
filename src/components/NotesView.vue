<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import IconDownload from "~icons/mingcute/download-2-line";
import IconFileUp from "~icons/mingcute/file-upload-line";
import IconSearch from "~icons/mingcute/search-line";
import IconX from "~icons/mingcute/close-line";
import { money } from "../../shared/core";
import { fill, t, tag } from "../i18n";
import {
  archiveSelected, clearFilters, company, emitters, filters, hasFilters, importFiles, importRequest, importing,
  logoUrlOf, notes, notesLoaded, openNote, section, selectedData, selectedEvents, selectedId, statusLabel, totals, closeNote, usage,
} from "../store";
import Drawer from "./Drawer.vue";
import Dropzone from "./Dropzone.vue";
import ExportModal from "./ExportModal.vue";
import FilterPopover from "./FilterPopover.vue";
import Modal from "./Modal.vue";
import NoteSheet from "./NoteSheet.vue";
import StatusMark from "./StatusMark.vue";

const input = ref<HTMLInputElement | null>(null);
const exportOpen = ref(false);
const confirmArchive = ref(false);
const dragging = ref(false);
let depth = 0;

const day = (iso: string) => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(tag.value) : "—";
const emitterName = (doc: string) => emitters.value.find((e) => e.doc === doc)?.name ?? doc;

function chips() {
  const out: { key: string; label: string; clear: () => void }[] = [];
  if (filters.status) out.push({ key: "status", label: statusLabel(filters.status), clear: () => { filters.status = ""; } });
  if (filters.emit) out.push({ key: "emit", label: emitterName(filters.emit), clear: () => { filters.emit = ""; } });
  if (filters.from) out.push({ key: "from", label: `${t.value.filterFrom} ${day(filters.from)}`, clear: () => { filters.from = ""; } });
  if (filters.to) out.push({ key: "to", label: `${t.value.filterTo} ${day(filters.to)}`, clear: () => { filters.to = ""; } });
  return out;
}
function onPick(e: Event) {
  const el = e.target as HTMLInputElement;
  const list = [...(el.files ?? [])];
  el.value = "";
  void importFiles(list);
}
const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files");
function onEnter(e: DragEvent) { if (hasFiles(e) && company.value) { depth += 1; dragging.value = true; } }
function onLeave() { depth = Math.max(0, depth - 1); if (!depth) dragging.value = false; }
function onDrop(e: DragEvent) {
  if (!hasFiles(e)) return;
  e.preventDefault(); depth = 0; dragging.value = false;
  if (company.value) void importFiles([...(e.dataTransfer?.files ?? [])]);
}
const onOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
onMounted(() => {
  window.addEventListener("dragenter", onEnter); window.addEventListener("dragleave", onLeave);
  window.addEventListener("dragover", onOver); window.addEventListener("drop", onDrop);
});
onUnmounted(() => {
  window.removeEventListener("dragenter", onEnter); window.removeEventListener("dragleave", onLeave);
  window.removeEventListener("dragover", onOver); window.removeEventListener("drop", onDrop);
});
watch(importRequest, () => input.value?.click());
async function doArchive() { confirmArchive.value = false; await archiveSelected(); }
</script>

<template>
  <section class="notes">
    <header class="head">
      <div class="title">
        <h1>{{ t.navNotes }}</h1>
        <p v-if="company && notesLoaded" class="meta">{{ fill(t.summary, { n: totals.count, total: money(totals.totalCents, tag) }) }}<span class="dot" aria-hidden="true">·</span>{{ fill(t.usage, { used: usage.used, limit: usage.limit }) }}</p>
      </div>
      <div v-if="company" class="actions">
        <button type="button" class="btn btn-quiet" :disabled="!notes.length" @click="exportOpen = true"><IconDownload width="16" height="16" />{{ t.exportMenu }}</button>
        <button type="button" class="btn btn-primary" :disabled="importing" @click="input?.click()"><IconFileUp width="17" height="17" />{{ importing ? t.importing : t.importXml }}</button>
        <input ref="input" type="file" accept=".xml,text/xml,application/xml" multiple class="sr-only" tabindex="-1" :aria-label="t.importXml" @change="onPick">
      </div>
    </header>

    <div v-if="!company" class="state">
      <h2>{{ t.noCompanyTitle }}</h2>
      <p>{{ t.noCompanyBody }}</p>
      <button type="button" class="btn btn-primary" @click="section = 'company'">{{ t.noCompanyCta }}</button>
    </div>

    <template v-else>
      <div v-if="notes.length || hasFilters" class="toolbar">
        <label class="search">
          <IconSearch width="17" height="17" />
          <span class="sr-only">{{ t.search }}</span>
          <input v-model="filters.q" type="search" class="q" :placeholder="t.search" autocomplete="off">
        </label>
        <FilterPopover />
      </div>
      <ul v-if="chips().length" class="chips" :aria-label="t.filters">
        <li v-for="c in chips()" :key="c.key" class="chip">{{ c.label }}
          <button type="button" class="tip" :data-tip="t.removeFilter" :aria-label="`${t.removeFilter}: ${c.label}`" @click="c.clear()"><IconX width="14" height="14" /></button>
        </li>
      </ul>

      <Dropzone v-if="notesLoaded && !notes.length && !hasFilters" @files="importFiles" />
      <div v-else-if="notesLoaded && !notes.length" class="state">
        <p>{{ t.noResults }}</p>
        <button type="button" class="btn btn-quiet" @click="clearFilters">{{ t.clearFilters }}</button>
      </div>

      <div v-else-if="notes.length" class="list">
        <table class="tbl" :aria-label="t.listLabel">
          <thead><tr>
            <th>{{ t.colNumber }}</th><th>{{ t.colEmitter }}</th><th class="hide-sm">{{ t.colRecipient }}</th>
            <th class="hide-sm">{{ t.colIssued }}</th><th>{{ t.colStatus }}</th><th class="num">{{ t.colTotal }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="n in notes" :key="n.id" :class="{ on: n.id === selectedId, void: n.status === 'cancelada' }">
              <td class="mono"><button type="button" class="open" :aria-label="`NF-e ${n.numero} · ${n.emitName}`" @click="openNote(n.id)">{{ n.numero }}</button></td>
              <td class="emit"><span>{{ n.emitName }}</span><small class="mono">{{ n.serie ? `${t.serie} ${n.serie}` : "" }}</small></td>
              <td class="hide-sm dest">{{ n.destName || "—" }}</td>
              <td class="hide-sm mono">{{ day(n.issuedAt) }}</td>
              <td><StatusMark :status="n.status" /></td>
              <td class="num mono val">{{ money(n.totalCents, tag) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <Drawer v-if="selectedData" @close="closeNote" @archive="confirmArchive = true">
      <NoteSheet :data="selectedData" :events="selectedEvents" :company-name="company?.name ?? ''"
        :logo-url="logoUrlOf(company)" />
    </Drawer>

    <ExportModal v-if="exportOpen" @close="exportOpen = false" />
    <Modal v-if="confirmArchive" :title="t.archiveTitle" alert @close="confirmArchive = false">
      <p class="body">{{ t.archiveBody }}</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-quiet" data-autofocus @click="confirmArchive = false">{{ t.cancel }}</button>
        <button type="button" class="btn btn-danger" @click="doArchive">{{ t.archiveConfirm }}</button>
      </div>
    </Modal>
    <Transition name="veil">
      <div v-if="dragging" class="veil" aria-hidden="true"><IconFileUp width="34" height="34" /><p>{{ t.dropRelease }}</p></div>
    </Transition>
  </section>
</template>

<style scoped>
.notes { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; gap: 14px; align-content: start; padding: 24px 28px 40px; max-width: 1280px; }
.head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
.meta { color: var(--muted); font-size: 13.5px; margin-top: 2px; }
.dot { margin: 0 8px; }
.actions { display: flex; gap: 8px; }
.toolbar { display: flex; gap: 8px; }
.search { position: relative; flex: 1; display: flex; align-items: center; color: var(--muted); }
.search svg { position: absolute; left: 12px; pointer-events: none; }
.q { width: 100%; min-height: 40px; padding: 0 12px 0 38px; border: 1px solid var(--line-field); border-radius: var(--r); background: var(--surface); color: var(--ink); }
.q:hover { border-color: #8b999d; }
.q:focus-visible { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px rgb(11 85 99 / 0.2); }
.q::-webkit-search-cancel-button { display: none; }
.chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.list { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); overflow-x: auto; }
tbody tr:hover { background: var(--surface-2); }
tbody tr.on { background: var(--accent-tint); box-shadow: inset 3px 0 0 var(--accent); }
tbody tr.void .val, tbody tr.void .open { text-decoration: line-through; color: var(--void); }
.open { border: 0; background: none; padding: 6px 4px; margin: -6px -4px; font: inherit; font-weight: 600; color: var(--ink); min-height: 32px; border-radius: var(--r-sm); }
.open::after { content: ""; position: absolute; inset: 0; }
tbody tr { position: relative; }
.emit span { display: block; font-weight: 500; }
.emit small { color: var(--muted); font-size: 12px; }
.dest { color: var(--muted); }
.val { font-weight: 600; }
.state { display: grid; gap: 10px; justify-items: start; padding: 36px 28px; background: var(--surface); border: 1px dashed var(--line-field); border-radius: var(--r); }
.state p { color: var(--muted); max-width: 520px; }
.body { color: var(--muted); margin-bottom: 18px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; }
.veil { position: fixed; inset: 0; z-index: 95; display: grid; place-content: center; justify-items: center; gap: 10px; background: rgb(20 33 38 / 0.82); color: #fff; font-size: 18px; font-weight: 600; pointer-events: none; }
.veil-enter-active, .veil-leave-active { transition: opacity var(--t-fast) var(--ease); }
.veil-enter-from, .veil-leave-to { opacity: 0; }
@media (max-width: 760px) {
  .notes { padding: 16px 14px 32px; }
  .hide-sm { display: none; }
  .actions .btn-quiet { display: none; }
  .head { align-items: center; }
  .list { overflow: visible; background: none; border: 0; }
  .tbl thead { display: none; }
  .tbl, .tbl tbody { display: block; }
  tbody tr { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "emit val" "num status"; gap: 6px 12px; align-items: center; padding: 12px 14px; margin-bottom: 8px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
  tbody tr.on { box-shadow: inset 3px 0 0 var(--accent); }
  tbody td { display: block; padding: 0; border: 0; }
  td.emit { grid-area: emit; } td.val { grid-area: val; text-align: right; }
  td:first-child { grid-area: num; } td:nth-child(5) { grid-area: status; justify-self: end; }
  td.mono:first-child::before { content: "Nº "; font-family: var(--font-ui); font-weight: 400; color: var(--muted); }
}
@media print { .notes > :not(.drawer) { display: none; } }
</style>
