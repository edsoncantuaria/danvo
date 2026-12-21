<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { chaveCheckDigit, splitChave, UF_CODES } from "../../shared/core";
import type { ChaveField } from "../../shared/core";
import { fill, t, tag } from "../i18n";
import { formatDoc } from "../../shared/core";

/**
 * Chave de acesso lida campo a campo. O destaque é um único retângulo que desliza (transform)
 * entre os campos e vira a leitura abaixo, e uma varredura inicial termina no dígito
 * verificador, que é a conferência de verdade (módulo 11).
 */
const props = withDefaults(defineProps<{ chave: string; sweep?: boolean }>(), { sweep: true });

const segments = computed(() => splitChave(props.chave));
const expectedDv = computed(() => chaveCheckDigit(props.chave.slice(0, 43)));
const valid = computed(() => String(expectedDv.value) === props.chave[43]);
const active = ref<ChaveField>("dv");
const settled = ref(false);
const track = ref<HTMLElement | null>(null);
const cells = new Map<string, HTMLElement>();
const box = ref({ x: 0, w: 0, y: 0, h: 0, ready: false });
let timers: number[] = [];
let ro: ResizeObserver | null = null;

const labelOf = (f: ChaveField): string => ({
  uf: t.value.segUf, yearMonth: t.value.segYearMonth, cnpj: t.value.segCnpj, model: t.value.segModel, serie: t.value.segSerie,
  number: t.value.segNumber, emission: t.value.segEmission, code: t.value.segCode, dv: t.value.segDv,
})[f];

const reading = computed(() => {
  const seg = segments.value.find((s) => s.field === active.value);
  if (!seg) return "";
  const d = seg.digits;
  switch (seg.field) {
    case "uf": return fill(t.value.segUfRead, { uf: UF_CODES[d] ?? d });
    case "yearMonth": {
      const month = new Date(2000 + Number(d.slice(0, 2)), Number(d.slice(2)) - 1, 1)
        .toLocaleDateString(tag.value, { month: "long" });
      return fill(t.value.segYearMonthRead, { month, year: 2000 + Number(d.slice(0, 2)) });
    }
    case "cnpj": return formatDoc(d);
    case "model": return fill(t.value.segModelRead, { model: d });
    case "serie": return `${t.value.serie} ${Number(d)}`;
    case "number": return `Nº ${Number(d)}`;
    case "emission": return d === "1" ? t.value.segEmissionRead : t.value.segEmissionOther;
    case "code": return t.value.segCodeRead;
    default: return fill(t.value.segDvRead, { dv: expectedDv.value });
  }
});

function measure() {
  const el = cells.get(active.value);
  const parent = track.value;
  if (!el || !parent) return;
  const a = el.getBoundingClientRect(); const b = parent.getBoundingClientRect();
  box.value = { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, ready: true };
}
function focusField(f: ChaveField) { settled.value = true; clearTimers(); active.value = f; }
function clearTimers() { timers.forEach((id) => window.clearTimeout(id)); timers = []; }
function runSweep() {
  clearTimers();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!props.sweep || reduced) { active.value = "dv"; settled.value = true; return; }
  settled.value = false;
  const order: ChaveField[] = ["uf", "yearMonth", "cnpj", "model", "serie", "number", "emission", "code", "dv"];
  order.forEach((f, i) => { timers.push(window.setTimeout(() => { active.value = f; }, 120 + i * 150)); });
  timers.push(window.setTimeout(() => { settled.value = true; }, 120 + order.length * 150));
}
watch(active, async () => { await nextTick(); measure(); });
watch(() => props.chave, () => { active.value = "uf"; void nextTick(runSweep); });
onMounted(async () => {
  await nextTick(); measure(); runSweep();
  if (track.value) { ro = new ResizeObserver(measure); ro.observe(track.value); }
});
onUnmounted(() => { clearTimers(); ro?.disconnect(); });
</script>
<template>
  <div class="chave">
    <div class="head">
      <span class="title">{{ t.accessKey }}</span>
      <span class="verdict" :class="{ bad: !valid, on: settled }" role="status">
        {{ settled ? (valid ? t.keyChecked : t.keyBad) : t.keyReading }}
      </span>
    </div>
    <div ref="track" class="track" role="group" :aria-label="t.accessKey">
      <span class="hl" :class="{ ready: box.ready, bad: active === 'dv' && !valid }"
        :style="{ width: `${box.w}px`, height: `${box.h}px`, transform: `translate(${box.x}px, ${box.y}px)` }" aria-hidden="true" />
      <button v-for="s in segments" :key="s.field" :ref="(el) => { if (el) cells.set(s.field, el as HTMLElement); }" type="button"
        class="seg mono" :class="{ on: active === s.field, dv: s.field === 'dv' }" :aria-label="`${labelOf(s.field)}: ${s.digits}`"
        @mouseenter="focusField(s.field)" @focus="focusField(s.field)">{{ s.digits }}</button>
    </div>
    <p class="read" aria-live="polite"><strong>{{ labelOf(active) }}</strong><span class="mono">{{ reading }}</span></p>
    <p class="hint">{{ t.keyHint }}</p>
  </div>
</template>
<style scoped>
.chave { display: grid; gap: 8px; }
.head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.title { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.verdict { font-size: 13px; font-weight: 600; color: var(--muted); transition: color var(--t-mid) var(--ease); }
.verdict.on { color: var(--ok); }
.verdict.on.bad { color: var(--danger); }
.track { position: relative; display: flex; flex-wrap: wrap; gap: 4px 2px; padding: 4px; }
.hl {
  position: absolute; left: 0; top: 0; border-radius: var(--r-sm); background: var(--wine); opacity: 0;
  transition: transform 260ms var(--ease), width 260ms var(--ease), height 260ms var(--ease), opacity var(--t-fast) var(--ease);
  pointer-events: none;
}
.hl.ready { opacity: 1; }
.hl.bad { background: var(--danger); }
.seg {
  position: relative; z-index: 1; border: 0; background: none; padding: 6px 8px; border-radius: var(--r-sm);
  font-size: 15px; letter-spacing: 0.02em; color: var(--ink); transition: color var(--t-fast) var(--ease);
}
.seg.dv { box-shadow: inset 0 -2px 0 var(--wine-line); }
.seg.on { color: #fff; }
.seg:focus-visible { outline: 2px solid var(--wine); outline-offset: 1px; }
.read { display: flex; gap: 10px; flex-wrap: wrap; align-items: baseline; min-height: 24px; font-size: 14px; }
.read strong { color: var(--wine); }
.hint { font-size: 12.5px; color: var(--muted); }
@media (max-width: 760px) { .seg { font-size: 14px; padding: 8px 8px; } }
</style>
