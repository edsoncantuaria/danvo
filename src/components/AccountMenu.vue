<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import IconPlans from "~icons/mingcute/bank-card-line";
import IconLogout from "~icons/mingcute/exit-line";
import { t } from "../i18n";
import { go, logout, section, user } from "../store";

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const initial = computed(() => (user.value?.name.trim()[0] ?? "?").toUpperCase());
const items = () => [...(root.value?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  await nextTick();
  items()[0]?.focus();
}
function onKey(e: KeyboardEvent) {
  if (!open.value) return;
  if (e.key === "Escape") { open.value = false; trigger.value?.focus(); return; }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const list = items();
  const at = list.indexOf(document.activeElement as HTMLElement);
  list[(at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
}
function onFocusOut(e: FocusEvent) { if (!root.value?.contains(e.relatedTarget as Node | null)) open.value = false; }
function plans() { open.value = false; go("plans"); }
</script>
<template>
  <div ref="root" class="account" @keydown="onKey" @focusout="onFocusOut">
    <button ref="trigger" type="button" class="avatar" :class="{ on: section === 'plans' }" :aria-label="t.accountMenu" aria-haspopup="menu" :aria-expanded="open" @click="toggle">{{ initial }}</button>
    <div v-if="open" class="pop menu">
      <p class="who"><strong>{{ user?.name }}</strong><small>{{ user?.email }}</small></p>
      <div role="menu" :aria-label="t.accountMenu">
        <button type="button" role="menuitem" class="menu-item" @click="plans"><IconPlans width="17" height="17" />{{ t.plansAccount }}</button>
        <div class="menu-sep" />
        <button type="button" role="menuitem" class="menu-item" @click="logout"><IconLogout width="17" height="17" />{{ t.logout }}</button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.account { position: relative; }
.avatar { width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--accent-line); background: var(--accent-tint); color: var(--accent); font-weight: 600; }
.avatar.on { border-color: var(--accent); }
.menu { right: 0; top: calc(100% + 8px); width: 260px; }
.who { display: grid; padding: 8px 12px 10px; border-bottom: 1px solid var(--line-soft); margin-bottom: 4px; overflow-wrap: anywhere; }
.who small { color: var(--muted); font-size: 12.5px; }
@media (max-width: 760px) { .avatar { width: 44px; height: 44px; } }
</style>
