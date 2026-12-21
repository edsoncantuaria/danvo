<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { ArrowRight } from "lucide-vue-next";
import { money, PLANS } from "../../shared/core";
import { locale, setLocale, t, tag } from "../i18n";
import type { Locale } from "../i18n";
import { sampleNote } from "../sample";
import { authMode, view } from "../store";
import Combobox from "./Combobox.vue";
import Logo from "./Logo.vue";
import NoteSheet from "./NoteSheet.vue";

const localeOptions = [
  { value: "pt", label: "Português (Brasil)", flag: "/flags/br.svg", code: "PT" },
  { value: "en", label: "English (US)", flag: "/flags/us.svg", code: "EN" },
  { value: "es", label: "Español (España)", flag: "/flags/es.svg", code: "ES" },
];
const root = ref<HTMLElement | null>(null);
const counters = ref<Record<string, number>>({ icms: 0, ipi: 0, pis: 0, cofins: 0, total: 0 });
const target = sampleNote.totals;
const taxRows = computed(() => [
  ["ICMS", counters.value["icms"] ?? 0], ["IPI", counters.value["ipi"] ?? 0],
  ["PIS", counters.value["pis"] ?? 0], ["COFINS", counters.value["cofins"] ?? 0],
] as [string, number][]);
const m = (cents: number) => money(cents, tag.value);
function start(mode: "register" | "login") { authMode.value = mode; view.value = "auth"; }
function scrollTo(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }

let io: IntersectionObserver | null = null;
let raf = 0;
function countUp() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goal = { icms: target.icmsCents, ipi: target.ipiCents, pis: target.pisCents, cofins: target.cofinsCents, total: target.totalCents };
  if (reduced) { counters.value = goal; return; }
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / 1100);
    const e = 1 - (1 - p) ** 3;
    counters.value = Object.fromEntries(Object.entries(goal).map(([k, v]) => [k, Math.round(v * e)]));
    if (p < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
onMounted(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = root.value?.querySelectorAll<HTMLElement>("[data-rv]") ?? [];
  if (reduced || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    countUp();
    return;
  }
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      if ((e.target as HTMLElement).dataset["rv"] === "count") countUp();
      io?.unobserve(e.target);
    }
  }, { threshold: 0.25 });
  els.forEach((el) => io?.observe(el));
});
onUnmounted(() => { io?.disconnect(); cancelAnimationFrame(raf); });
</script>

<template>
  <div ref="root" class="lp">
    <section class="hero dark">
      <header class="bar">
        <div class="brand"><Logo :size="32" inverse /><span>Danvo</span></div>
        <div class="bar-end">
          <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact dark align="right" @update:model-value="(v) => setLocale(v as Locale)" />
          <button type="button" class="btn btn-outline-light" @click="start('login')">{{ t.login }}</button>
        </div>
      </header>
      <div class="hero-grid">
        <div class="copy">
          <p class="eyebrow mono" data-rv>{{ t.lpEyebrow }}</p>
          <h1 data-rv>{{ t.lpTitle }}</h1>
          <p class="sub" data-rv>{{ t.lpSub }}</p>
          <div class="ctas" data-rv>
            <button type="button" class="btn btn-light" @click="start('register')">{{ t.lpCta }}<ArrowRight :size="17" :stroke-width="1.9" /></button>
            <button type="button" class="btn btn-outline-light" @click="scrollTo('como')">{{ t.lpCtaSecond }}</button>
          </div>
        </div>
        <figure class="proof" data-rv>
          <div class="frame"><NoteSheet :data="sampleNote" :events="[]" company-name="" :logo-url="null" /></div>
          <figcaption>{{ t.lpSampleNote }}</figcaption>
        </figure>
      </div>
    </section>

    <section id="como" class="steps">
      <h2 data-rv>{{ t.lpStepsTitle }}</h2>
      <ol class="rail" data-rv>
        <li><h3>{{ t.lpStep1t }}</h3><p>{{ t.lpStep1 }}</p></li>
        <li><h3>{{ t.lpStep2t }}</h3><p>{{ t.lpStep2 }}</p></li>
        <li><h3>{{ t.lpStep3t }}</h3><p>{{ t.lpStep3 }}</p></li>
      </ol>
    </section>

    <section class="rep">
      <div class="rep-copy" data-rv>
        <h2>{{ t.lpReportTitle }}</h2>
        <p>{{ t.lpReportBody }}</p>
      </div>
      <div class="rep-table" data-rv="count">
        <p class="rep-total mono">{{ m(counters["total"] ?? 0) }}</p>
        <dl>
          <div v-for="[label, cents] in taxRows" :key="label"><dt>{{ label }}</dt><dd class="mono">{{ m(cents) }}</dd></div>
        </dl>
      </div>
    </section>

    <section class="plans">
      <div class="plans-head" data-rv><h2>{{ t.lpPlansTitle }}</h2><p>{{ t.lpPlansSub }}</p></div>
      <ul data-rv>
        <li v-for="p in PLANS" :key="p.id">
          <strong>{{ p.name }}</strong>
          <span class="mono">{{ p.notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</span>
          <span class="mono price">{{ p.priceCentsYear === 0 ? t.free : m(p.priceCentsYear) + t.perYear }}</span>
        </li>
      </ul>
    </section>

    <section class="final dark">
      <h2 data-rv>{{ t.lpFinalTitle }}</h2>
      <button type="button" class="btn btn-light" data-rv @click="start('register')">{{ t.lpFinalCta }}<ArrowRight :size="17" :stroke-width="1.9" /></button>
      <button type="button" class="btn-link on" data-rv @click="start('login')">{{ t.lpLogin }}</button>
      <p class="foot">{{ t.lpFooter }}</p>
    </section>
  </div>
</template>

<style scoped>
.lp { --pad: clamp(20px, 5vw, 72px); }
.dark { background: var(--wine-deep); color: #fff; }
[data-rv] { opacity: 0; transform: translateY(16px); transition: opacity 520ms var(--ease), transform 520ms var(--ease); }
[data-rv].in { opacity: 1; transform: none; }
.hero { padding: 0 var(--pad) 56px; overflow: hidden; }
.bar { display: flex; justify-content: space-between; align-items: center; padding: 20px 0; }
.brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 600; font-size: 19px; }
.bar-end { display: flex; align-items: center; gap: 10px; }
.hero-grid { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(28px, 4vw, 64px); align-items: start; padding-top: clamp(24px, 5vw, 56px); }
.copy { display: grid; gap: 20px; justify-items: start; align-self: center; }
.eyebrow { font-size: 13px; letter-spacing: 0.08em; color: var(--wine-on-dark); }
h1 { font-size: clamp(34px, 4.4vw, 56px); line-height: 1.04; letter-spacing: -0.025em; }
.sub { color: #e3cdd4; font-size: 17px; line-height: 1.55; max-width: 480px; }
.ctas { display: flex; flex-wrap: wrap; gap: 10px; }
.ctas .btn { min-height: 48px; font-size: 15px; }
.proof { margin: 0; }
.frame { position: relative; max-height: 600px; overflow: hidden; border-radius: var(--r) var(--r) 0 0; color: var(--ink); box-shadow: 0 30px 80px rgb(0 0 0 / 0.4); }
.frame::after { content: ""; position: absolute; inset: auto 0 0 0; height: 120px; background: linear-gradient(to top, rgb(255 255 255), rgb(255 255 255 / 0)); pointer-events: none; }
figcaption { margin-top: 10px; font-size: 13px; color: #c9aab4; }
.steps { padding: clamp(56px, 8vw, 110px) var(--pad); display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(24px, 5vw, 80px); }
h2 { font-size: clamp(26px, 3vw, 36px); line-height: 1.12; letter-spacing: -0.02em; max-width: 14em; }
.rail { list-style: none; margin: 0; padding: 0 0 0 36px; position: relative; display: grid; gap: 34px; }
.rail::before { content: ""; position: absolute; left: 7px; top: 8px; bottom: 8px; width: 2px; background: var(--wine); transform: scaleY(0); transform-origin: top; transition: transform 1100ms var(--ease) 200ms; }
.rail.in::before { transform: scaleY(1); }
.rail li { position: relative; }
.rail li::before { content: ""; position: absolute; left: -36px; top: 7px; width: 16px; height: 16px; border-radius: 50%; background: var(--bg); border: 2px solid var(--wine); }
h3 { font-size: 19px; margin-bottom: 6px; }
.rail p { color: var(--muted); max-width: 560px; font-size: 16px; }
.rep { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(24px, 5vw, 80px); align-items: center; padding: clamp(48px, 7vw, 96px) var(--pad); background: var(--surface); }
.rep-copy { display: grid; gap: 14px; }
.rep-copy p { color: var(--muted); font-size: 16px; max-width: 460px; }
.rep-table { border: 1px solid var(--line); border-radius: var(--r); padding: 24px; background: var(--surface-2); }
.rep-total { font-size: clamp(30px, 4vw, 46px); font-weight: 600; letter-spacing: -0.02em; margin-bottom: 14px; }
dl { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 28px; }
dl div { display: flex; justify-content: space-between; padding: 11px 0; border-top: 1px solid var(--line); }
dt { color: var(--muted); }
dd { margin: 0; font-weight: 600; }
.plans { padding: clamp(48px, 7vw, 96px) var(--pad); display: grid; grid-template-columns: minmax(0, 4fr) minmax(0, 8fr); gap: clamp(24px, 5vw, 80px); }
.plans-head { display: grid; gap: 12px; align-content: start; }
.plans-head p { color: var(--muted); max-width: 380px; }
.plans ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.plans li { display: grid; grid-template-columns: 1.2fr 1.4fr auto; gap: 16px; padding: 16px 0; border-bottom: 1px solid var(--line); align-items: baseline; }
.price { font-weight: 600; text-align: right; }
.final { display: grid; justify-items: start; gap: 18px; padding: clamp(56px, 8vw, 104px) var(--pad) 36px; }
.final h2 { max-width: 16em; }
.final .btn { min-height: 52px; font-size: 16px; }
.btn-link.on { color: var(--wine-on-dark); }
.foot { margin-top: 36px; font-size: 13px; color: #b79aa4; }
@media (max-width: 900px) {
  .hero-grid, .steps, .rep, .plans { grid-template-columns: 1fr; }
  .frame { max-height: 520px; }
}
@media (max-width: 520px) {
  .ctas .btn { width: 100%; }
  .plans li { grid-template-columns: 1fr auto; }
  .plans li span:nth-child(2) { display: none; }
  dl { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  [data-rv] { opacity: 1; transform: none; transition: none; }
  .rail::before { transform: none; transition: none; }
}
</style>
