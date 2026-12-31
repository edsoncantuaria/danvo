<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import IconChevronDown from "~icons/mingcute/down-line";
import IconChevronUp from "~icons/mingcute/up-line";
import IconDownload from "~icons/mingcute/download-2-line";
import IconEllipsis from "~icons/mingcute/more-1-line";
import IconPrinter from "~icons/mingcute/print-line";
import IconArchive from "~icons/mingcute/archive-line";
import IconX from "~icons/mingcute/close-line";
import { t } from "../i18n";
import { download, selectedIndex, notes, selectedId, stepNote } from "../store";

const emit = defineEmits<{ close: []; archive: [] }>();
const menu = ref(false);
const print = () => window.print();
const root = ref<HTMLElement | null>(null);
function onKey(e: KeyboardEvent) {
  if (e.defaultPrevented) return;
  if (e.key === "Escape") { if (menu.value) menu.value = false; else emit("close"); }
}
function onFocusOut(e: FocusEvent) {
  if (!(e.currentTarget as HTMLElement).querySelector(".menu-wrap")?.contains(e.relatedTarget as Node | null)) menu.value = false;
}
onMounted(() => { document.addEventListener("keydown", onKey); root.value?.focus(); });
onUnmounted(() => document.removeEventListener("keydown", onKey));
</script>
<template>
  <div class="scrim" @mousedown.self="emit('close')" />
  <aside ref="root" class="drawer" tabindex="-1" role="dialog" :aria-label="t.navNotes">
    <div class="bar" @focusout="onFocusOut">
      <button type="button" class="btn btn-ghost btn-icon tip tip-below" :data-tip="t.closeSheet" :aria-label="t.closeSheet" @click="emit('close')"><IconX width="19" height="19" /></button>
      <div class="step">
        <button type="button" class="btn btn-ghost btn-icon tip tip-below" :data-tip="t.prevNote" :aria-label="t.prevNote" :disabled="selectedIndex <= 0" @click="stepNote(-1)"><IconChevronUp width="19" height="19" /></button>
        <button type="button" class="btn btn-ghost btn-icon tip tip-below" :data-tip="t.nextNote" :aria-label="t.nextNote" :disabled="selectedIndex >= notes.length - 1" @click="stepNote(1)"><IconChevronDown width="19" height="19" /></button>
      </div>
      <div class="menu-wrap">
        <button type="button" class="btn btn-quiet btn-icon" :aria-label="t.sheetActions" aria-haspopup="menu" :aria-expanded="menu" @click="menu = !menu"><IconEllipsis width="19" height="19" /></button>
        <div v-if="menu" class="pop menu" role="menu" :aria-label="t.sheetActions">
          <button type="button" role="menuitem" class="menu-item" @click="menu = false; download(`/api/notes/${selectedId}/xml`)"><IconDownload width="17" height="17" />{{ t.downloadXml }}</button>
          <button type="button" role="menuitem" class="menu-item" @click="menu = false; print()"><IconPrinter width="17" height="17" />{{ t.print }}</button>
          <div class="menu-sep" />
          <button type="button" role="menuitem" class="menu-item danger" @click="menu = false; emit('archive')"><IconArchive width="17" height="17" />{{ t.archive }}</button>
        </div>
      </div>
    </div>
    <div class="body"><slot /></div>
  </aside>
</template>
<style scoped>
.scrim { position: fixed; inset: 0; z-index: 80; background: rgb(20 33 38 / 0.35); animation: fade var(--t-mid) var(--ease); }
.drawer {
  position: fixed; z-index: 85; top: 0; right: 0; bottom: 0; width: min(800px, 100vw); display: flex; flex-direction: column;
  background: var(--bg); box-shadow: -12px 0 40px rgb(20 33 38 / 0.2); outline: none; animation: slide var(--t-mid) var(--ease);
}
.bar { display: flex; align-items: center; gap: 4px; padding: 10px 14px; background: var(--surface); border-bottom: 1px solid var(--line); }
.step { display: flex; margin-right: auto; }
.menu-wrap { position: relative; }
.menu { right: 0; top: calc(100% + 6px); width: 260px; }
.body { flex: 1; overflow-y: auto; padding: 16px; }
@keyframes fade { from { opacity: 0; } }
@keyframes slide { from { transform: translateX(32px); opacity: 0; } }
@media (max-width: 760px) { .body { padding: 0; } .bar { padding: 6px 8px; } }
@media print { .scrim, .bar { display: none; } .drawer { position: static; width: auto; box-shadow: none; animation: none; } .body { overflow: visible; padding: 0; } }
</style>
