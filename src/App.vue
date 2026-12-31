<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import IconMenu from "~icons/mingcute/menu-line";
import { locale, localeOptions, localeTag, setLocale, t } from "./i18n";
import type { Locale } from "./i18n";
import { boot, go, section, view } from "./store";
import type { Section } from "./store";
import AccountMenu from "./components/AccountMenu.vue";
import AuthPanel from "./components/AuthPanel.vue";
import Combobox from "./components/Combobox.vue";
import CompanyView from "./components/CompanyView.vue";
import Landing from "./components/Landing.vue";
import Logo from "./components/Logo.vue";
import NavDrawer from "./components/NavDrawer.vue";
import NotesView from "./components/NotesView.vue";
import PlansView from "./components/PlansView.vue";
import ReportView from "./components/ReportView.vue";
import Toasts from "./components/Toasts.vue";

const drawer = ref(false);
const nav = computed<{ id: Section; label: string }[]>(() => [
  { id: "notes", label: t.value.navNotes },
  { id: "report", label: t.value.navReport },
  { id: "company", label: t.value.navCompany },
]);
onMounted(() => { document.documentElement.lang = localeTag[locale.value]; void boot(); });
</script>

<template>
  <Landing v-if="view === 'landing'" />
  <AuthPanel v-else-if="view === 'auth'" />
  <div v-else class="shell">
    <header class="topbar">
      <button type="button" class="btn btn-ghost btn-icon menu" :aria-label="t.openMenu" aria-haspopup="dialog" :aria-expanded="drawer" @click="drawer = true"><IconMenu width="22" height="22" /></button>
      <div class="brand"><Logo :size="30" /><span>Danvo</span></div>
      <nav class="items" :aria-label="t.mainNav">
        <button v-for="n in nav" :key="n.id" type="button" class="item" :class="{ on: section === n.id }" :aria-current="section === n.id ? 'page' : undefined" @click="go(n.id)">{{ n.label }}</button>
      </nav>
      <div class="end">
        <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact align="right" @update:model-value="(v) => setLocale(v as Locale)" />
        <AccountMenu />
      </div>
    </header>
    <NavDrawer v-if="drawer" :items="nav" @close="drawer = false" />
    <main class="main">
      <NotesView v-if="section === 'notes'" />
      <ReportView v-else-if="section === 'report'" />
      <CompanyView v-else-if="section === 'company'" />
      <PlansView v-else />
    </main>
  </div>
  <Toasts />
</template>

<style scoped>
.topbar { position: sticky; top: 0; z-index: 50; display: flex; align-items: center; gap: 24px; min-height: 60px; padding: 0 28px; background: var(--surface); border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-title); font-weight: 600; font-size: 22px; }
.items { display: flex; align-self: stretch; gap: 4px; }
.item { position: relative; padding: 0 14px; border: 0; background: none; color: var(--muted); font-weight: 500; }
.item::after { content: ""; position: absolute; left: 14px; right: 14px; bottom: 0; height: 2px; background: var(--accent); opacity: 0; transition: opacity var(--t-fast) var(--ease); }
.item:hover { color: var(--ink); }
.item.on { color: var(--accent); font-weight: 600; }
.item.on::after { opacity: 1; }
.end { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.menu { display: none; }
.main { min-width: 0; }
.main > :deep(section) { margin-inline: auto; }
@media (max-width: 760px) {
  .topbar { gap: 8px; padding: 0 10px; }
  .menu { display: inline-flex; }
  .items { display: none; }
  .brand { font-size: 20px; }
}
@media (max-width: 359px) { .brand span { display: none; } }
@media print { .topbar { display: none; } }
</style>
