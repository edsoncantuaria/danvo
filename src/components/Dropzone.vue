<script setup lang="ts">
import { ref } from "vue";
import IconFileUp from "~icons/mingcute/file-upload-line";
import { t } from "../i18n";
import { importing } from "../store";

const emit = defineEmits<{ files: [File[]] }>();
const input = ref<HTMLInputElement | null>(null);
const over = ref(false);
defineExpose({ open: () => input.value?.click() });

function onPick(e: Event) {
  const el = e.target as HTMLInputElement;
  const list = [...(el.files ?? [])];
  el.value = "";
  if (list.length) emit("files", list);
}
function onDrop(e: DragEvent) {
  over.value = false;
  const list = [...(e.dataTransfer?.files ?? [])];
  if (list.length) emit("files", list);
}
</script>
<template>
  <div class="drop" :class="{ over }" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="onDrop">
    <IconFileUp width="28" height="28" class="ico" />
    <h3>{{ over ? t.dropRelease : t.dropTitle }}</h3>
    <p>{{ t.dropHint }}</p>
    <button type="button" class="btn btn-primary" :disabled="importing" @click="input?.click()">{{ importing ? t.importing : t.dropPick }}</button>
    <input ref="input" type="file" accept=".xml,text/xml,application/xml" multiple class="sr-only" tabindex="-1" :aria-label="t.importXml" @change="onPick">
  </div>
</template>
<style scoped>
.drop {
  display: grid; justify-items: center; gap: 10px; padding: 48px 24px; text-align: center;
  border: 1.5px dashed var(--line-field); border-radius: var(--r); background: var(--surface);
 
}
.drop.over { border-color: var(--accent); background: var(--accent-tint); }
.ico { color: var(--accent); }
h3 { font-size: 17px; }
p { max-width: 420px; color: var(--muted); }
.btn { margin-top: 6px; }
</style>
