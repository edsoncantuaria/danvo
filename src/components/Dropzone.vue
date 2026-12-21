<script setup lang="ts">
import { ref } from "vue";
import { FileUp } from "lucide-vue-next";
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
    <FileUp :size="28" :stroke-width="1.5" class="ico" />
    <h3>{{ over ? t.dropRelease : t.dropTitle }}</h3>
    <p>{{ t.dropHint }}</p>
    <button type="button" class="btn btn-primary" :disabled="importing" @click="input?.click()">{{ importing ? t.importing : t.dropPick }}</button>
    <input ref="input" type="file" accept=".xml,text/xml,application/xml" multiple class="sr-only" tabindex="-1" :aria-label="t.importXml" @change="onPick">
  </div>
</template>
<style scoped>
.drop {
  display: grid; justify-items: center; gap: 10px; padding: 48px 24px; text-align: center;
  border: 1.5px dashed #a69ea1; border-radius: var(--r); background: var(--surface);
  transition: border-color var(--t-fast) var(--ease), background-color var(--t-fast) var(--ease);
}
.drop.over { border-color: var(--wine); background: var(--wine-tint); }
.ico { color: var(--wine); }
h3 { font-size: 17px; }
p { max-width: 420px; color: var(--muted); }
.btn { margin-top: 6px; }
</style>
