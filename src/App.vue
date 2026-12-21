<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { Building2, ChartColumn, CreditCard, FileText, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-vue-next";
import type { Component } from "vue";
import { locale, setLocale, t } from "./i18n";
import type { Locale } from "./i18n";
import { boot, loadBilling, loadReport, logout, section, view } from "./store";
import type { Section } from "./store";
import AuthPanel from "./components/AuthPanel.vue";
import Combobox from "./components/Combobox.vue";
import CompanyView from "./components/CompanyView.vue";
import Landing from "./components/Landing.vue";
import Logo from "./components/Logo.vue";
import NotesView from "./components/NotesView.vue";
import PlansView from "./components/PlansView.vue";
import ReportView from "./components/ReportView.vue";
import Toasts from "./components/Toasts.vue";

const collapsed = ref(localStorage.getItem("danvo-rail") === "1");
watch(collapsed, (v) => localStorage.setItem("danvo-rail", v ? "1" : "0"));
const nav: { id: Section; icon: Component; label: () => string }[] = [
  { id: "notes", icon: FileText, label: () => t.value.navNotes },
  { id: "report", icon: ChartColumn, label: () => t.value.navReport },
  { id: "company", icon: Building2, label: () => t.value.navCompany },
  { id: "plans", icon: CreditCard, label: () => t.value.navPlans },
];
const localeOptions = [
  { value: "pt", label: "Português (Brasil)", flag: "/flags/br.svg", code: "PT" },
  { value: "en", label: "English (US)", flag: "/flags/us.svg", code: "EN" },
  { value: "es", label: "Español (España)", flag: "/flags/es.svg", code: "ES" },
];
function go(id: Section) {
  section.value = id;
  if (id === "report") void loadReport();
  if (id === "plans") void loadBilling();
}
onMounted(() => { document.documentElement.lang = locale.value === "pt" ? "pt-BR" : locale.value; void boot(); });
</script>

<template>
  <Landing v-if="view === 'landing'" />
  <AuthPanel v-else-if="view === 'auth'" />
  <div v-else class="shell" :class="{ collapsed }">
    <aside class="rail" :aria-label="t.mainNav">
      <div class="brand"><Logo :size="32" /><span class="word">Danvo</span></div>
      <nav class="items">
        <button v-for="n in nav" :key="n.id" type="button" class="item tip tip-right" :class="{ on: section === n.id }"
          :data-tip="collapsed ? n.label() : undefined" :aria-label="n.label()" :aria-current="section === n.id ? 'page' : undefined" @click="go(n.id)">
          <component :is="n.icon" :size="20" :stroke-width="1.7" /><span class="lbl">{{ n.label() }}</span>
        </button>
      </nav>
      <div class="foot">
        <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact up @update:model-value="(v) => setLocale(v as Locale)" />
        <button type="button" class="item tip tip-right" :data-tip="collapsed ? t.logout : undefined" :aria-label="t.logout" @click="logout">
          <LogOut :size="20" :stroke-width="1.7" /><span class="lbl">{{ t.logout }}</span>
        </button>
        <button type="button" class="item toggle tip tip-right" :data-tip="collapsed ? t.expandMenu : undefined" :aria-label="collapsed ? t.expandMenu : t.collapseMenu" :aria-expanded="!collapsed" @click="collapsed = !collapsed">
          <PanelLeftOpen v-if="collapsed" :size="20" :stroke-width="1.7" /><PanelLeftClose v-else :size="20" :stroke-width="1.7" />
          <span class="lbl">{{ t.collapseMenu }}</span>
        </button>
      </div>
    </aside>
    <header class="mbar">
      <div class="mbrand"><Logo :size="28" /><span>Danvo</span></div>
      <div class="mend">
        <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact align="right" @update:model-value="(v) => setLocale(v as Locale)" />
        <button type="button" class="btn btn-ghost btn-icon" :aria-label="t.logout" @click="logout"><LogOut :size="20" :stroke-width="1.7" /></button>
      </div>
    </header>
    <main class="main">
      <NotesView v-if="section === 'notes'" />
      <ReportView v-else-if="section === 'report'" />
      <CompanyView v-else-if="section === 'company'" />
      <PlansView v-else />
    </main>
    <nav class="tabbar" :aria-label="t.mainNav">
      <button v-for="n in nav" :key="n.id" type="button" :class="{ on: section === n.id }" :aria-current="section === n.id ? 'page' : undefined" @click="go(n.id)">
        <component :is="n.icon" :size="21" :stroke-width="1.7" /><span>{{ n.label() }}</span>
      </button>
    </nav>
  </div>
  <Toasts />
</template>

<style scoped>
.shell { display: grid; grid-template-columns: 224px minmax(0, 1fr); min-height: 100dvh; transition: grid-template-columns var(--t-mid) var(--ease); }
.shell.collapsed { grid-template-columns: 64px minmax(0, 1fr); }
.rail { position: sticky; top: 0; height: 100dvh; display: flex; flex-direction: column; gap: 8px; padding: 14px 10px; background: var(--surface); border-right: 1px solid var(--line); z-index: 50; }
.brand { display: flex; align-items: center; gap: 10px; padding: 2px 6px 14px; font-weight: 600; font-size: 18px; letter-spacing: -0.01em; white-space: nowrap; }
.items { display: grid; gap: 2px; }
.item { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 0 12px; border: 0; border-radius: var(--r); background: none; color: var(--muted); font-weight: 500; white-space: nowrap; text-align: left; transition: background-color var(--t-fast) var(--ease), color var(--t-fast) var(--ease); }
.item:hover { background: var(--surface-2); color: var(--ink); }
.item.on { background: var(--wine-tint); color: var(--wine); font-weight: 600; box-shadow: inset 3px 0 0 var(--wine); }
.item svg { flex: none; }
.foot { margin-top: auto; display: grid; gap: 2px; }
.foot :deep(.cb) { margin-bottom: 6px; }
.foot :deep(.cb-trigger) { width: 100%; }
.lbl, .word { transition: opacity var(--t-fast) var(--ease); }
.collapsed .lbl, .collapsed .word { opacity: 0; pointer-events: none; position: absolute; width: 1px; overflow: hidden; }
.collapsed .item { justify-content: center; padding: 0; }
.collapsed .brand { justify-content: center; padding-inline: 0; }
.collapsed .foot :deep(.cb-value) { display: none; }
.collapsed .foot :deep(.chev) { display: none; }
.collapsed .foot :deep(.cb-trigger) { justify-content: center; padding: 0; }
.main { min-width: 0; }
.tabbar, .mbar { display: none; }
@media (max-width: 760px) {
  .shell, .shell.collapsed { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; padding-bottom: 64px; }
  .rail { display: none; }
  .mbar { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; background: var(--surface); border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 40; grid-row: 1; }
  .mbrand { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 17px; }
  .mend { display: flex; align-items: center; gap: 4px; }
  .main { grid-row: 2; }
  .tabbar { display: grid; grid-template-columns: repeat(4, 1fr); position: fixed; z-index: 60; left: 0; right: 0; bottom: 0; background: var(--surface); border-top: 1px solid var(--line); padding: 4px 4px calc(4px + env(safe-area-inset-bottom)); }
  .tabbar button { display: grid; justify-items: center; align-content: center; gap: 2px; min-height: 52px; border: 0; background: none; color: var(--muted); font-size: 12px; font-weight: 500; border-radius: var(--r); }
  .tabbar button.on { color: var(--wine); font-weight: 600; background: var(--wine-tint); }
}
@media print { .rail, .tabbar, .mbar { display: none; } .shell { display: block; } }
</style>
