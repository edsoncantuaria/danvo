<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { chaveCheckDigit, splitChave, UF_CODES } from "../../shared/core";
import type { ChaveField } from "../../shared/core";
import { fill, t, tag } from "../i18n";
import { formatDoc } from "../../shared/core";

/**
 * Chave de acesso lida campo a campo. Os campos entram em sequência e o dígito verificador,
 * que é a conferência de verdade (módulo 11), aparece por último. Só transform e opacity.
 */
const props = withDefaults(defineProps<{ chave: string; sweep?: boolean }>(), { sweep: true });

const segments = computed(() => splitChave(props.chave));
const expectedDv = computed(() => chaveCheckDigit(props.chave.slice(0, 43)));
const valid = computed(() => String(expectedDv.value) === props.chave[43]);
const active = ref<ChaveField>("dv");
const settled = ref(false);
let timer = 0;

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

function focusField(f: ChaveField) { window.clearTimeout(timer); settled.value = true; active.value = f; }
/** Os campos entram a cada 140 ms (CSS); a conferência aparece depois do último. */
function runSequence() {
  window.clearTimeout(timer);
  active.value = "dv";
  settled.value = !props.sweep || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!settled.value) timer = window.setTimeout(() => { settled.value = true; }, segments.value.length * 140);
}
watch(() => props.chave, runSequence);
onMounted(runSequence);
onUnmounted(() => window.clearTimeout(timer));
</script>
<template>
  <div class="chave">
    <div class="head">
      <span class="title">{{ t.accessKey }}</span>
      <span class="verdict" :class="{ bad: !valid, on: settled }" role="status">
        {{ settled ? (valid ? t.keyChecked : t.keyBad) : t.keyReading }}
      </span>
    </div>
    <div class="track" :class="{ run: sweep }" role="group" :aria-label="t.accessKey">
      <button v-for="(s, i) in segments" :key="`${chave}-${s.field}`" type="button" :style="{ '--i': i }"
        class="seg mono" :class="{ on: active === s.field, dv: s.field === 'dv', bad: s.field === 'dv' && !valid }" :aria-label="`${labelOf(s.field)}: ${s.digits}`"
        @mouseenter="focusField(s.field)" @focus="focusField(s.field)"><span>{{ s.digits }}</span></button>
    </div>
    <p class="read" aria-live="polite"><strong>{{ labelOf(active) }}</strong><span class="mono">{{ reading }}</span></p>
    <p class="hint">{{ t.keyHint }}</p>
  </div>
</template>
<style scoped>
.chave { display: grid; gap: 8px; }
.head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.title { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.verdict { font-size: 13px; font-weight: 600; color: var(--muted); }
.verdict.on { color: var(--ok); animation: seg-check 280ms var(--ease); }
.verdict.on.bad { color: var(--danger); }
.track { display: flex; flex-wrap: wrap; gap: 4px 2px; padding: 4px 0; }
.seg {
  position: relative; isolation: isolate; border: 0; background: none; padding: 6px 8px; border-radius: var(--r-sm);
  font-size: 15px; color: var(--ink);
}
.run .seg { animation: seg-in 280ms var(--ease) both; animation-delay: calc(var(--i) * 140ms); }
.seg::before { content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--accent); opacity: 0; transition: opacity var(--t-fast) var(--ease); }
.seg.dv { box-shadow: inset 0 -2px 0 var(--accent-line); }
.seg.on { color: #fff; }
.seg.on::before { opacity: 1; }
.seg.bad::before { background: var(--danger); }
.seg:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@keyframes seg-in { from { opacity: 0; transform: translateY(6px); } }
@keyframes seg-check { from { opacity: 0; } }
.read { display: flex; gap: 10px; flex-wrap: wrap; align-items: baseline; min-height: 24px; font-size: 14px; }
.read strong { color: var(--accent); }
.hint { font-size: 12.5px; color: var(--muted); }
@media (max-width: 760px) { .seg { font-size: 14px; padding: 10px 8px; } }
</style>
