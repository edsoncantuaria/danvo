<script setup lang="ts">
import { computed, ref } from "vue";
import { t } from "../i18n";
import { exportFile } from "../store";
import Modal from "./Modal.vue";

const emit = defineEmits<{ close: [] }>();
const kind = ref("notes");
const format = ref("csv");
const kinds = computed(() => [
  { id: "notes", label: t.value.exportNotes, hint: t.value.exportNotesHint },
  { id: "items", label: t.value.exportItems, hint: t.value.exportItemsHint },
  { id: "backup", label: t.value.exportBackup, hint: t.value.exportBackupHint },
]);
const effectiveFormat = computed(() => (kind.value === "backup" ? "json" : format.value));
function go() { exportFile(effectiveFormat.value, kind.value); emit("close"); }
</script>
<template>
  <Modal :title="t.exportTitle" @close="emit('close')">
    <div class="radios" role="radiogroup" :aria-label="t.exportTitle">
      <label v-for="k in kinds" :key="k.id" class="radio" :class="{ on: kind === k.id }">
        <input v-model="kind" type="radio" name="kind" :value="k.id" class="sr-only">
        <span class="dot" aria-hidden="true" />
        <span><strong>{{ k.label }}</strong><small>{{ k.hint }}</small></span>
      </label>
    </div>
    <div v-if="kind !== 'backup'" class="seg" role="radiogroup" aria-label="Formato">
      <label v-for="f in ['csv', 'json']" :key="f" :class="{ on: format === f }">
        <input v-model="format" type="radio" name="fmt" :value="f" class="sr-only">{{ f.toUpperCase() }}
      </label>
    </div>
    <p class="note">{{ t.exportFiltered }}</p>
    <div class="actions">
      <button type="button" class="btn btn-quiet" @click="emit('close')">{{ t.cancel }}</button>
      <button type="button" class="btn btn-primary" data-autofocus @click="go">{{ t.exportDownload }}</button>
    </div>
  </Modal>
</template>
<style scoped>
.radios { display: grid; gap: 8px; margin-bottom: 14px; }
.radio { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border: 1px solid var(--line); border-radius: var(--r); cursor: pointer; transition: border-color var(--t-fast) var(--ease), background-color var(--t-fast) var(--ease); }
.radio:hover { border-color: #9c9699; }
.radio.on { border-color: var(--wine); background: var(--wine-tint); }
.radio:has(:focus-visible) { outline: 2px solid var(--wine); outline-offset: 2px; }
.dot { flex: none; width: 18px; height: 18px; margin-top: 2px; border-radius: 50%; border: 1.5px solid #8a8184; display: grid; place-items: center; }
.radio.on .dot { border-color: var(--wine); }
.radio.on .dot::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--wine); }
small { display: block; color: var(--muted); font-size: 13px; margin-top: 2px; }
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; margin-bottom: 12px; }
.seg label { min-width: 72px; min-height: 40px; display: grid; place-items: center; font-weight: 500; cursor: pointer; }
.seg label.on { background: var(--wine); color: #fff; }
.seg label:has(:focus-visible) { outline: 2px solid var(--wine); outline-offset: -2px; }
.note { color: var(--muted); font-size: 13px; margin-bottom: 18px; }
.actions { display: flex; justify-content: flex-end; gap: 10px; }
</style>
