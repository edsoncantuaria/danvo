<script setup lang="ts">
import { money, PLANS } from "../../shared/core";
import type { NoteData } from "../../shared/core";
import type { Dict } from "../i18n";
import NoteSheet from "./NoteSheet.vue";

defineProps<{ t: Dict; tag: string }>();
const emit = defineEmits<{ start: []; plans: [] }>();

const sample: NoteData = {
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
</script>

<template>
  <main class="landing">
    <section class="hero">
      <p class="kicker">Kevlo · NF-e XML</p>
      <h1>{{ t.heroTitle }}</h1>
      <p class="sub">{{ t.heroSub }}</p>
      <div class="actions">
        <button type="button" class="cta" @click="emit('start')">{{ t.heroCta }}</button>
        <button type="button" class="ghost" @click="emit('plans')">{{ t.heroSecond }}</button>
      </div>
      <p class="sample-label">{{ t.sampleLabel }}</p>
      <div class="sample">
        <NoteSheet :data="sample" :events="[]" :t="t" :tag="tag" company-name="Kevlo" :logo-url="null" :status-label="t.authorized" />
      </div>
    </section>

    <section class="how">
      <h2>{{ t.howTitle }}</h2>
      <ol>
        <li><strong>{{ t.how1t }}</strong><p>{{ t.how1 }}</p></li>
        <li><strong>{{ t.how2t }}</strong><p>{{ t.how2 }}</p></li>
        <li><strong>{{ t.how3t }}</strong><p>{{ t.how3 }}</p></li>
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
.landing { background: linear-gradient(180deg, #3D1454 0, #270B38 900px); color: #F8F7FA; }
.hero { max-width: 1080px; margin: 0 auto; padding: 56px 20px 64px; }
.kicker { margin: 0; color: #FF7A9E; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 14px 0; font-size: clamp(34px, 6vw, 58px); line-height: 1.05; max-width: 760px; font-weight: 750; }
.sub { margin: 0; max-width: 720px; font-size: 18px; line-height: 1.6; color: #E4D9F2; }
.actions { display: flex; gap: 12px; flex-wrap: wrap; margin: 28px 0 36px; }
.cta {
  min-height: 50px; padding: 0 26px; border: 0; border-radius: 8px; background: #FF7A9E; color: #270B38;
  font: inherit; font-weight: 750; font-size: 16px; cursor: pointer;
}
.cta:hover { background: #FF93B0; }
.ghost {
  min-height: 50px; padding: 0 22px; border-radius: 8px; background: transparent; color: #F8F7FA;
  border: 1.5px solid #8E6FB8; font: inherit; font-weight: 650; cursor: pointer;
}
.sample-label { margin: 0 0 10px; font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: #C9B4E4; font-weight: 700; }
.sample { transform: rotate(-.4deg); }
@media (prefers-reduced-motion: no-preference) {
  .sample { animation: rise .5s ease-out; }
  @keyframes rise { from { transform: translateY(18px) rotate(-1.2deg); opacity: 0; } to { transform: translateY(0) rotate(-.4deg); opacity: 1; } }
}
.how, .plans { max-width: 1080px; margin: 0 auto; padding: 48px 20px; }
.how h2, .plans h2 { font-size: 30px; margin: 0 0 24px; }
.how ol { list-style: none; margin: 0; padding: 0; }
.how li {
  display: grid; grid-template-columns: 260px 1fr; gap: 24px; padding: 20px 0;
  border-top: 1px dashed #8E6FB8;
}
.how li strong { font-size: 18px; color: #FF7A9E; }
.how li p { margin: 0; color: #E4D9F2; line-height: 1.6; max-width: 640px; }
.plans-sub { color: #E4D9F2; margin: -12px 0 24px; }
.plans ul { list-style: none; margin: 0; padding: 0; }
.plans li {
  display: grid; grid-template-columns: 1.2fr 1fr 1fr auto; gap: 18px; align-items: center;
  padding: 18px 0; border-top: 1px solid #5B2A86;
}
.plan-name { font-size: 20px; font-weight: 750; }
.plan-limit, .plan-price { color: #E4D9F2; font-variant-numeric: tabular-nums; }
.plan-price { font-weight: 700; color: #F8F7FA; }
.plans button {
  min-height: 44px; padding: 0 18px; border-radius: 7px; border: 1.5px solid #FF7A9E;
  background: transparent; color: #FF7A9E; font: inherit; font-weight: 700; cursor: pointer;
}
.plans button:hover { background: #FF7A9E; color: #270B38; }
footer { max-width: 1080px; margin: 0 auto; padding: 28px 20px 44px; color: #C9B4E4; font-size: 13px; border-top: 1px dashed #8E6FB8; }
@media (max-width: 720px) {
  .hero { padding-top: 36px; }
  .how li { grid-template-columns: 1fr; gap: 6px; }
  .plans li { grid-template-columns: 1fr auto; }
  .plan-limit { grid-column: 1; }
  .plans button { grid-row: span 2; }
}
</style>
