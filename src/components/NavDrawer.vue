<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from "vue";
import IconX from "~icons/mingcute/close-line";
import { t } from "../i18n";
import { go, section } from "../store";
import type { Section } from "../store";
import Logo from "./Logo.vue";

defineProps<{ items: { id: Section; label: string }[] }>();
const emit = defineEmits<{ close: [] }>();
const panel = ref<HTMLElement | null>(null);
let opener: Element | null = null;

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") { emit("close"); return; }
  if (e.key !== "Tab") return;
  const list = [...(panel.value?.querySelectorAll<HTMLElement>("button") ?? [])];
  const first = list[0]; const last = list[list.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
}
function pick(id: Section) { go(id); emit("close"); }
const wide = window.matchMedia("(min-width: 761px)");
const onWide = () => { if (wide.matches) emit("close"); };
onMounted(async () => {
  opener = document.activeElement;
  document.addEventListener("keydown", onKey);
  wide.addEventListener("change", onWide);
  await nextTick();
  panel.value?.querySelector<HTMLElement>("button")?.focus();
});
onUnmounted(() => {
  document.removeEventListener("keydown", onKey);
  wide.removeEventListener("change", onWide);
  if (opener instanceof HTMLElement) opener.focus();
});
</script>
<template>
  <div class="navscrim" @click="emit('close')" />
  <div ref="panel" class="navdrawer" role="dialog" aria-modal="true" :aria-label="t.mainNav">
    <div class="head">
      <span class="brand"><Logo :size="28" />Danvo</span>
      <button type="button" class="btn btn-ghost btn-icon" :aria-label="t.closeMenu" @click="emit('close')"><IconX width="20" height="20" /></button>
    </div>
    <nav>
      <button v-for="n in items" :key="n.id" type="button" class="menu-item" :class="{ on: section === n.id }" :aria-current="section === n.id ? 'page' : undefined" @click="pick(n.id)">{{ n.label }}</button>
    </nav>
  </div>
</template>
<style scoped>
.navscrim { position: fixed; inset: 0; z-index: 80; background: rgb(20 33 38 / 0.45); animation: fade var(--t-mid) var(--ease); }
.navdrawer { position: fixed; z-index: 85; top: 0; bottom: 0; left: 0; width: min(280px, 85vw); padding: 10px; background: var(--surface); overflow-y: auto; animation: slide var(--t-mid) var(--ease); }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.brand { display: flex; align-items: center; gap: 10px; padding-left: 4px; font-family: var(--font-title); font-weight: 600; font-size: 22px; }
.menu-item.on { background: var(--accent-tint); color: var(--accent); font-weight: 600; }
@keyframes fade { from { opacity: 0; } }
@keyframes slide { from { transform: translateX(-100%); } }
</style>
