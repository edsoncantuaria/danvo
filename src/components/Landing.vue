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
.landing { background: #FFFFFF; color: #1A1D21; }
.hero { max-width: 860px; margin: 0 auto; padding: 56px 20px 56px; text-align: center; }
.kicker { margin: 0; color: #4C2A73; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 14px auto; font-size: clamp(26px, 3.4vw, 32px); line-height: 1.12; letter-spacing: -0.01em; max-width: 760px; font-weight: 600; }
.sub { margin: 0 auto; max-width: 640px; font-size: 13px; line-height: 1.55; color: #5F6B7A; }
.actions { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin: 28px 0 40px; }
.cta {
  min-height: 44px; padding: 0 24px; border: 1px solid #1A1D21; border-radius: 6px; background: #1A1D21; color: #FFFFFF;
  font: inherit; font-weight: 600; font-size: 14px; cursor: pointer;
}
.cta:hover { background: #344054; }
.ghost {
  min-height: 44px; padding: 0 16px; border-radius: 5px; background: #FFFFFF; color: #1A1D21;
  border: 1px solid #D0D5DD; font: inherit; font-weight: 500; cursor: pointer;
}
.sample { max-width: 820px; margin: 0 auto; text-align: left; }
.sample-label { margin: 0 0 10px; text-align: left; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #5F6B7A; font-weight: 600; }
@media (prefers-reduced-motion: no-preference) {
  .sample { animation: rise .4s ease-out; }
  @keyframes rise { from { transform: translateY(10px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
}
.how, .plans { max-width: 860px; margin: 0 auto; padding: 48px 20px; }
.how h2, .plans h2 { font-size: 17px; font-weight: 600; margin: 0 0 16px; }
.how ol { list-style: none; margin: 0; padding: 0; }
.how li {
  display: grid; grid-template-columns: 260px 1fr; gap: 24px; padding: 20px 0;
  border-top: 1px solid #E3E6EA;
}
.how li strong { font-size: 13px; font-weight: 600; color: #1A1D21; }
.how li p { margin: 0; color: #5F6B7A; line-height: 1.55; max-width: 640px; }
.plans-sub { color: #5F6B7A; margin: -8px 0 16px; }
.plans ul { list-style: none; margin: 0; padding: 0; }
.plans li {
  display: grid; grid-template-columns: 1.2fr 1fr 1fr auto; gap: 18px; align-items: center;
  padding: 18px 0; border-top: 1px solid #E3E6EA;
}
.plan-name { font-size: 14px; font-weight: 600; }
.plan-limit, .plan-price { color: #5F6B7A; font-variant-numeric: tabular-nums; }
.plan-price { font-weight: 600; color: #1A1D21; }
.plans button {
  min-height: 32px; padding: 0 16px; border-radius: 5px; border: 1px solid #D0D5DD;
  background: #FFFFFF; color: #1A1D21; font: inherit; font-weight: 500; cursor: pointer;
}
.plans button:hover { background: #F2F4F7; }
footer { max-width: 860px; margin: 0 auto; padding: 28px 20px 44px; color: #5F6B7A; font-size: 13px; border-top: 1px solid #E3E6EA; }
@media (max-width: 720px) {
  .hero { padding-top: 36px; }
  .how li { grid-template-columns: 1fr; gap: 6px; }
  .plans li { grid-template-columns: 1fr auto; }
  .plan-limit { grid-column: 1; }
  .plans button { grid-row: span 2; }
}
</style>
