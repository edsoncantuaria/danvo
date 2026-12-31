<script setup lang="ts">
import { computed } from "vue";
import IconArrowRight from "~icons/mingcute/arrow-right-line";
import IconCheck from "~icons/mingcute/check-circle-line";
import { splitChave } from "../../shared/core";
import type { ChaveField } from "../../shared/core";
import { locale, localeOptions, setLocale, t } from "../i18n";
import type { Locale } from "../i18n";
import { sampleNote } from "../sample";
import { authMode, view } from "../store";
import Combobox from "./Combobox.vue";
import Logo from "./Logo.vue";

const segments = splitChave(sampleNote.chave);
const labels = computed<Record<ChaveField, string>>(() => ({
  uf: t.value.segUf, yearMonth: t.value.segYearMonth, cnpj: t.value.segCnpj, model: t.value.segModel, serie: t.value.segSerie,
  number: t.value.segNumber, emission: t.value.segEmission, code: t.value.segCode, dv: t.value.segDv,
}));
const points = computed(() => [
  [t.value.lpStep1t, t.value.lpStep1], [t.value.lpStep2t, t.value.lpStep2], [t.value.lpStep3t, t.value.lpStep3],
] as const);
function start(mode: "register" | "login") { authMode.value = mode; view.value = "auth"; }
</script>

<template>
  <div class="lp">
    <header class="bar">
      <div class="brand"><Logo :size="32" /><span>Danvo</span></div>
      <div class="bar-end">
        <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact align="right" @update:model-value="(v) => setLocale(v as Locale)" />
        <button type="button" class="btn btn-quiet" @click="start('login')">{{ t.login }}</button>
      </div>
    </header>

    <main>
      <section class="hero">
        <h1>{{ t.lpTitle }}</h1>
        <p class="lead">{{ t.lpSub }}</p>
        <button type="button" class="btn btn-primary cta" @click="start('register')">{{ t.lpCta }}<IconArrowRight width="18" height="18" /></button>

        <figure class="proof">
          <ol class="key">
            <li v-for="(s, i) in segments" :key="s.field" :class="s.field" :style="{ '--i': i }">
              <span class="name">{{ labels[s.field] }}</span>
              <span class="digits mono">{{ s.digits }}</span>
            </li>
          </ol>
          <p class="checked" :style="{ '--i': segments.length }"><IconCheck width="18" height="18" />{{ t.keyChecked }}</p>
          <figcaption>{{ t.lpExample }}</figcaption>
        </figure>
      </section>

      <section class="points" :aria-label="t.lpPoints">
        <div v-for="[title, body] in points" :key="title">
          <h2>{{ title }}</h2>
          <p>{{ body }}</p>
        </div>
      </section>
    </main>

    <footer class="foot"><Logo :size="24" /><span>Danvo</span></footer>
  </div>
</template>

<style scoped>
.lp { --pad: clamp(16px, 5vw, 72px); min-height: 100dvh; display: flex; flex-direction: column; }
main { flex: 1; }
.bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 12px var(--pad); background: var(--surface); border-bottom: 1px solid var(--line); }
.brand, .foot { display: flex; align-items: center; gap: 10px; font-family: var(--font-title); font-weight: 600; font-size: 22px; }
.bar-end { display: flex; align-items: center; gap: 8px; }
.hero { display: grid; justify-items: start; gap: 20px; padding: clamp(36px, 7vw, 88px) var(--pad) clamp(40px, 6vw, 72px); }
h1 { font-size: clamp(36px, 6vw, 68px); line-height: 1.06; max-width: 16em; text-wrap: balance; }
.lead { font-size: clamp(16px, 1.6vw, 19px); color: var(--muted); max-width: 36em; }
.cta { min-height: 48px; font-size: 16px; padding: 0 22px; }
.proof { margin: 20px 0 0; width: 100%; display: grid; gap: 12px; }
.key { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.key li {
  display: grid; align-content: space-between; gap: 6px; padding: 10px 12px; min-width: 0;
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--r);
  animation: seg-in 280ms var(--ease) both; animation-delay: calc(var(--i) * 140ms);
}
.key li.cnpj { flex-grow: 1; }
.key li.dv { border-color: var(--accent); background: var(--accent-tint); }
.name { font-size: 12px; color: var(--muted); }
.digits { font-size: clamp(16px, 2vw, 24px); white-space: nowrap; }
.checked {
  display: flex; align-items: center; gap: 8px; color: var(--ok); font-weight: 600;
  animation: seg-check 280ms var(--ease) both; animation-delay: calc(var(--i) * 140ms);
}
figcaption { font-size: 13px; color: var(--muted); }
@keyframes seg-in { from { opacity: 0; transform: translateY(10px); } }
@keyframes seg-check { from { opacity: 0; } }
.points { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 32px; padding: 0 var(--pad) clamp(48px, 7vw, 88px); }
.points div { border-top: 1px solid var(--line-field); padding: 18px 0; }
.points h2 { font-size: 24px; margin-bottom: 6px; }
.points p { color: var(--muted); font-size: 15px; max-width: 34em; }
.foot { padding: 20px var(--pad); border-top: 1px solid var(--line); font-size: 18px; }
@media (max-width: 760px) {
  .points { grid-template-columns: 1fr; }
  .cta { width: 100%; }
}
</style>
