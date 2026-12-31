<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from "vue";
import IconX from "~icons/mingcute/close-line";
import { t } from "../i18n";

const props = withDefaults(defineProps<{ title: string; alert?: boolean; width?: number }>(), { alert: false, width: 440 });
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLElement | null>(null);
let opener: Element | null = null;

const focusable = () => [...(dialog.value?.querySelectorAll<HTMLElement>("button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex='-1'])") ?? [])];
function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") { e.stopPropagation(); emit("close"); return; }
  if (e.key !== "Tab") return;
  const items = focusable();
  const first = items[0]; const last = items[items.length - 1];
  if (!first || !last) return;
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
onMounted(async () => {
  opener = document.activeElement;
  document.addEventListener("keydown", onKey, true);
  await nextTick();
  (dialog.value?.querySelector<HTMLElement>("[data-autofocus]") ?? focusable()[0])?.focus();
});
onUnmounted(() => {
  document.removeEventListener("keydown", onKey, true);
  if (opener instanceof HTMLElement) opener.focus();
});
</script>
<template>
  <div class="overlay" @mousedown.self="emit('close')">
    <div ref="dialog" class="modal" :style="{ maxWidth: `${props.width}px` }" :role="alert ? 'alertdialog' : 'dialog'" aria-modal="true" :aria-label="title">
      <header>
        <h2>{{ title }}</h2>
        <button type="button" class="btn btn-ghost btn-icon tip tip-below" :data-tip="t.close" :aria-label="t.close" @click="emit('close')"><IconX width="18" height="18" /></button>
      </header>
      <slot />
    </div>
  </div>
</template>
<style scoped>
.overlay { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 16px; background: rgb(20 33 38 / 0.58); animation: fade var(--t-mid) var(--ease); }
.modal { width: 100%; background: var(--surface); border-radius: var(--r); border: 1px solid var(--line); padding: 20px 22px 22px; box-shadow: 0 24px 60px rgb(20 33 38 / 0.35); animation: rise var(--t-mid) var(--ease); }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -4px -8px 12px 0; }
h2 { font-size: 17px; line-height: 1.3; }
@keyframes fade { from { opacity: 0; } }
@keyframes rise { from { opacity: 0; transform: translateY(10px); } }
</style>
