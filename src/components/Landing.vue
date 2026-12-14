<script setup lang="ts">
import { computed, ref } from "vue";
import { money, PLANS } from "../../shared/core";
import type { NoteData } from "../../shared/core";
import type { Dict } from "../i18n";
import NoteSheet from "./NoteSheet.vue";

const props = defineProps<{ t: Dict; tag: string }>();
const emit = defineEmits<{ start: []; plans: [] }>();

const base: NoteData = {
  chave: "35261211222333000181550010000010421381204576", chaveValid: true,
  numero: "1042", serie: "1", model: "55", nature: "Venda de mercadoria",
  issuedAt: "2026-12-08T10:24:00-03:00", exitAt: "", status: "autorizada",
  protocol: "135261200104201", protocolAt: "2026-12-08T10:24:05-03:00", protocolReason: "Autorizado o uso da NF-e",
  emit: { doc: "11222333000181", name: "Distribuidora Horizonte Fictícia LTDA", fantasy: "Horizonte", ie: "110042490114", address: "Rua das Palmeiras, 1200, Centro", city: "São Paulo", uf: "SP", cep: "01001000", phone: "1133334444", email: "" },
  dest: { doc: "44555666000199", name: "Mercado Central Exemplo ME", fantasy: "", ie: "123456789110", address: "Av. Paulista, 900, Bela Vista", city: "São Paulo", uf: "SP", cep: "04538133", phone: "", email: "contato@exemplo-ficticio.com.br" },
  items: [
    { n: 1, code: "SKU-001", description: "Caixa organizadora 30L tampa violeta", ncm: "39249000", cfop: "5102", unit: "UN", qty: 40, unitPriceCents: 3250, totalCents: 130000, discountCents: 0, icmsCents: 23400, icmsRate: 18, ipiCents: 6500, pisCents: 2145, cofinsCents: 9880 },
    { n: 2, code: "SKU-002", description: "Etiqueta adesiva rolo 1000 un", ncm: "48211000", cfop: "5102", unit: "CX", qty: 12, unitPriceCents: 4890, totalCents: 58680, discountCents: 0, icmsCents: 10562, icmsRate: 18, ipiCents: 0, pisCents: 968, cofinsCents: 4460 },
    { n: 3, code: "SKU-003", description: "Fita de arquear 12mm rolo 1000m", ncm: "39202019", cfop: "5101", unit: "UN", qty: 8, unitPriceCents: 7425, totalCents: 59400, discountCents: 0, icmsCents: 10692, icmsRate: 18, ipiCents: 0, pisCents: 980, cofinsCents: 4514 },
  ],
  totals: { productsCents: 248080, icmsBaseCents: 248080, icmsCents: 44654, ipiCents: 6500, pisCents: 4093, cofinsCents: 18854, freightCents: 18000, insuranceCents: 0, discountCents: 5000, otherCents: 0, totalCents: 267580, taxCents: 74101 },
  duplicates: [{ n: "001", due: "2027-01-07", valueCents: 133790 }, { n: "002", due: "2027-02-06", valueCents: 133790 }],
  transport: { mode: "0", carrier: "Transportes Exemplo Fictício LTDA", carrierDoc: "11222333000181", plate: "ABC1D23", uf: "SP", volumes: "3", grossKg: "45.000", netKg: "42.500" },
  payment: "15",
  additionalInfo: "Documento fictício de exemplo. Sem valor fiscal.",
  taxInfo: "",
};

const samples: NoteData[] = [
  base,
  {
    ...base, numero: "1041", status: "cancelada",
    chave: "35261211222333000181550010000010411381204561",
    protocol: "135261200104188", protocolReason: "Cancelamento homologado",
    totals: { ...base.totals, totalCents: 189400, taxCents: 51230, icmsCents: 31040 },
  },
  {
    ...base, numero: "1043", status: "aguardando",
    chave: "35261211222333000181550010000010431381204583",
    protocol: "", protocolAt: "", protocolReason: "",
    totals: { ...base.totals, totalCents: 96420, taxCents: 26180, icmsCents: 15890 },
  },
];

const selected = ref(0);
const current = computed<NoteData>(() => samples[selected.value] ?? base);
const statusLabel = computed(() => ({
  autorizada: props.t.authorized,
  cancelada: props.t.cancelled,
  aguardando: props.t.waiting,
  denegada: props.t.denied,
}[current.value.status]));
const labelOf = (s: NoteData) => ({
  autorizada: props.t.authorized,
  cancelada: props.t.cancelled,
  aguardando: props.t.waiting,
  denegada: props.t.denied,
}[s.status]);
</script>

<template>
  <main class="landing">
    <section class="hero">
      <p class="kicker">Kevlo · NF-e XML</p>
      <h1>{{ t.heroTitle }}</h1>
      <div class="hero-row">
        <p class="sub">{{ t.heroSub }}</p>
        <div class="actions">
          <button type="button" class="cta" @click="emit('start')">{{ t.heroCta }}</button>
          <button type="button" class="ghost" @click="emit('plans')">{{ t.heroSecond }}</button>
        </div>
      </div>

      <p class="sample-label">{{ t.sampleLabel }} · {{ t.stackLabel }}</p>
      <div class="pile-wrap">
        <div class="pile-tabs" role="tablist" :aria-label="t.stackLabel">
          <button
            v-for="(s, i) in samples" :key="s.numero" type="button" role="tab"
            :aria-selected="selected === i" :class="['pile-tab', s.status, { on: selected === i }]"
            @click="selected = i"
          >
            <span class="tab-num">Nº {{ s.numero }}</span>
            <span class="tab-status">{{ labelOf(s) }}</span>
          </button>
        </div>
        <div class="pile">
          <div class="sheet-back back-2" aria-hidden="true" />
          <div class="sheet-back back-1" aria-hidden="true" />
          <div :key="current.chave" class="sheet-front">
            <NoteSheet :data="current" :events="[]" :t="t" :tag="tag" company-name="Kevlo" :logo-url="null" :status-label="statusLabel" />
            <p class="tax-margin">
              <span>{{ t.taxSum }}</span>
              <strong>{{ money(current.totals.taxCents, tag) }}</strong>
              <span class="tax-detail">ICMS {{ money(current.totals.icmsCents, tag) }}</span>
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="how">
      <h2>{{ t.howTitle }}</h2>
      <ol>
        <li><span class="step-num">01</span><strong>{{ t.how1t }}</strong><p>{{ t.how1 }}</p></li>
        <li><span class="step-num">02</span><strong>{{ t.how2t }}</strong><p>{{ t.how2 }}</p></li>
        <li><span class="step-num">03</span><strong>{{ t.how3t }}</strong><p>{{ t.how3 }}</p></li>
      </ol>
    </section>

    <section class="plans" id="planos">
      <h2>{{ t.plansTitle }}</h2>
      <p class="plans-sub">{{ t.plansSub }}</p>
      <ul>
        <li v-for="plan in PLANS" :key="plan.id">
          <span class="plan-name">{{ plan.name }}</span>
          <span class="plan-limit">{{ plan.notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</span>
          <span class="plan-price">{{ plan.priceCentsYear === 0 ? t.free : money(plan.priceCentsYear, tag) + t.perYear }}</span>
          <button type="button" @click="emit('start')">{{ plan.priceCentsYear === 0 ? t.startFree : t.choosePlan }}</button>
        </li>
      </ul>
    </section>
    <footer>{{ t.footer }}</footer>
  </main>
</template>

<style scoped>
.landing {
  background:
    repeating-linear-gradient(90deg, rgba(255,255,255,.045) 0 2px, transparent 2px 7px, rgba(255,255,255,.03) 7px 10px, transparent 10px 22px) top / 100% 120px no-repeat,
    #3D1454;
  color: #F8F7FA;
}
.hero, .how, .plans, footer { max-width: 1120px; margin: 0 auto; padding-left: 24px; padding-right: 24px; }
.hero { padding-top: 56px; padding-bottom: 64px; }
.kicker { margin: 0; color: #FF7A9E; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 16px 0 0; font-size: clamp(38px, 5.6vw, 64px); line-height: 1.04; letter-spacing: -0.02em; max-width: 820px; font-weight: 700; }
.hero-row { display: flex; gap: 32px; align-items: end; justify-content: space-between; flex-wrap: wrap; margin-top: 20px; }
.sub { margin: 0; max-width: 600px; font-size: 15px; line-height: 1.6; color: #E4D9EE; }
.actions { display: flex; gap: 12px; flex-wrap: wrap; }
.cta {
  min-height: 52px; padding: 0 28px; border: 0; border-radius: 8px; background: #FF7A9E; color: #270B38;
  font: inherit; font-weight: 700; font-size: 15px; cursor: pointer;
}
.cta:hover { background: #FF93B0; }
.ghost {
  min-height: 52px; padding: 0 20px; border-radius: 8px; background: transparent; color: #F8F7FA;
  border: 1px solid rgba(248,247,250,.55); font: inherit; font-weight: 600; cursor: pointer;
}
.ghost:hover { border-color: #F8F7FA; }
.sample-label { margin: 48px 0 14px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #D8C6E8; font-weight: 700; }
.pile-wrap { display: grid; grid-template-columns: 168px 1fr; gap: 20px; align-items: start; }
.pile-tabs { display: grid; gap: 10px; }
.pile-tab {
  text-align: left; font: inherit; cursor: pointer; border: 0; border-radius: 4px 10px 10px 4px;
  background: #ECE9EF; color: #17121D; padding: 12px 14px 12px 18px; min-height: 56px;
  box-shadow: inset 4px 0 0 #B9A8CC; opacity: .72;
  transition: transform 180ms ease, opacity 180ms ease;
}
.pile-tab:hover { opacity: .92; }
.pile-tab.on { opacity: 1; transform: translateX(8px); box-shadow: inset 4px 0 0 #FF7A9E; }
.pile-tab .tab-num { display: block; font-weight: 700; font-size: 14px; font-variant-numeric: tabular-nums; }
.pile-tab .tab-status { display: block; font-size: 12px; margin-top: 2px; font-weight: 600; }
.pile-tab.autorizada .tab-status { color: #5B2A86; }
.pile-tab.cancelada .tab-status { color: #A4133C; }
.pile-tab.aguardando .tab-status { color: #8A5A00; }
.pile { position: relative; }
.sheet-back { position: absolute; inset: 0; background: #ECE9EF; border-radius: 6px; }
.back-1 { transform: rotate(-1.1deg) translate(-8px, 8px); opacity: .55; }
.back-2 { transform: rotate(1.4deg) translate(10px, 14px); opacity: .35; }
.sheet-front { position: relative; }
.tax-margin {
  margin: 14px 0 0; display: flex; gap: 14px; align-items: baseline; flex-wrap: wrap;
  color: #E4D9EE; font-size: 13px;
}
.tax-margin strong { color: #FF7A9E; font-size: 20px; font-variant-numeric: tabular-nums; }
.tax-detail { font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: no-preference) {
  .sheet-front { animation: assent .45s cubic-bezier(.22,1,.36,1); }
  @keyframes assent {
    from { transform: translateY(-18px) rotate(-1.2deg); opacity: 0; }
    to { transform: translateY(0) rotate(0); opacity: 1; }
  }
}
.how, .plans { padding-top: 56px; padding-bottom: 16px; }
.how h2, .plans h2 { font-size: clamp(24px, 3vw, 34px); font-weight: 700; letter-spacing: -0.01em; margin: 0 0 20px; }
.how ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.how li { background: #F8F7FA; color: #17121D; border-radius: 6px; padding: 20px; box-shadow: inset 0 4px 0 #FF7A9E; }
.step-num { display: block; font-weight: 700; color: #5B2A86; font-variant-numeric: tabular-nums; margin-bottom: 10px; }
.how li strong { display: block; font-size: 15px; font-weight: 700; margin-bottom: 8px; }
.how li p { margin: 0; color: #4A4257; line-height: 1.6; font-size: 13.5px; }
.plans-sub { color: #E4D9EE; margin: -8px 0 16px; }
.plans ul { list-style: none; margin: 0; padding: 0; background: #F8F7FA; color: #17121D; border-radius: 6px; padding: 8px 20px; }
.plans li {
  display: grid; grid-template-columns: 1.2fr 1fr 1fr auto; gap: 18px; align-items: center;
  padding: 18px 0; border-top: 1px solid #E0D8EA;
}
.plans li:first-child { border-top: 0; }
.plan-name { font-size: 15px; font-weight: 700; }
.plan-limit, .plan-price { color: #4A4257; font-variant-numeric: tabular-nums; }
.plan-price { font-weight: 700; color: #17121D; }
.plans button {
  min-height: 44px; padding: 0 18px; border-radius: 8px; border: 1px solid #5B2A86;
  background: transparent; color: #5B2A86; font: inherit; font-weight: 700; cursor: pointer;
}
.plans button:hover { background: #5B2A86; color: #F8F7FA; }
footer { padding-top: 32px; padding-bottom: 48px; color: #D8C6E8; font-size: 13px; }
@media (max-width: 760px) {
  .hero { padding-top: 36px; }
  .pile-wrap { grid-template-columns: 1fr; }
  .pile-tabs { grid-template-columns: repeat(3, 1fr); }
  .pile-tab { border-radius: 10px 10px 4px 4px; box-shadow: inset 0 4px 0 #B9A8CC; padding: 10px 12px; }
  .pile-tab.on { transform: translateY(4px); box-shadow: inset 0 4px 0 #FF7A9E; }
  .how ol { grid-template-columns: 1fr; }
  .plans li { grid-template-columns: 1fr auto; }
  .plan-limit { grid-column: 1; }
  .plans button { grid-row: span 2; }
  .cta, .ghost { flex: 1; white-space: nowrap; padding: 0 14px; }
}
</style>
