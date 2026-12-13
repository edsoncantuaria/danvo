<script setup lang="ts">
import { computed, ref } from "vue";
import { money, PLANS, planById } from "../../shared/core";
import type { Dict } from "../i18n";
import type { Company, Report, Subscription } from "../api";
import Picker from "./Picker.vue";
import InfoTip from "./InfoTip.vue";

const props = defineProps<{
  t: Dict; tag: string; tab: "report" | "plans" | "company";
  report: Report | null; plan: string; subscriptions: Subscription[];
  providers: { stripe: boolean; mercadopago: boolean };
  company: Company | null; statusLabel: (s: string) => string;
}>();
const emit = defineEmits<{
  checkout: [{ plan?: string; provider: string; installments: number; payNowCents?: number; subscriptionId?: number }];
  saveCompany: [FormData];
}>();

const m = (cents: number) => money(cents, props.tag);
const chosenPlan = ref("profissional");
const installments = ref("3");
const provider = ref("mercadopago");
const payMode = ref("full");
const payAmount = ref("");
const installmentOptions = computed(() =>
  Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` })));
const providerOptions = computed(() => [
  { value: "mercadopago", label: "Mercado Pago" },
  { value: "stripe", label: "Stripe" },
]);
const planOptions = computed(() => PLANS.filter((p) => p.id !== "free")
  .map((p) => ({ value: p.id, label: `${p.name} · ${m(p.priceCentsYear)}${props.t.perYear}` })));
const payOptions = computed(() => [
  { value: "full", label: props.t.payFull },
  { value: "part", label: props.t.payPart },
]);
const anyProvider = computed(() => props.providers.stripe || props.providers.mercadopago);

function doCheckout() {
  const payNowCents = payMode.value === "part"
    ? Math.round(Number(payAmount.value.replace(",", ".")) * 100) : undefined;
  emit("checkout", {
    plan: chosenPlan.value, provider: provider.value,
    installments: Number(installments.value), payNowCents,
  });
}
function payRest(sub: Subscription) {
  emit("checkout", { provider: provider.value, installments: Number(installments.value), subscriptionId: sub.id });
}

const companyName = ref(props.company?.name ?? "");
const companyCnpj = ref(props.company?.cnpj ?? "");
const logoFile = ref<File | null>(null);
const logoPreview = ref<string | null>(null);
const removeLogo = ref(false);
function onLogo(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  logoFile.value = file;
  removeLogo.value = false;
  logoPreview.value = file ? URL.createObjectURL(file) : null;
}
function submitCompany() {
  const form = new FormData();
  form.set("name", companyName.value);
  form.set("cnpj", companyCnpj.value);
  if (logoFile.value) form.set("logo", logoFile.value);
  if (removeLogo.value) form.set("removeLogo", "1");
  emit("saveCompany", form);
}
</script>

<template>
  <section v-if="tab === 'report'" class="panel">
    <h2>{{ t.reportTitle }} <InfoTip :text="t.infoReport" :label="t.reportTitle" /></h2>
    <template v-if="report">
      <p class="big">{{ m(report.taxes.totalCents) }} <small>· {{ report.count }} {{ t.notesCount }}</small></p>
      <dl class="taxes">
        <div><dt>ICMS</dt><dd>{{ m(report.taxes.icmsCents) }}</dd></div>
        <div><dt>IPI</dt><dd>{{ m(report.taxes.ipiCents) }}</dd></div>
        <div><dt>PIS</dt><dd>{{ m(report.taxes.pisCents) }}</dd></div>
        <div><dt>COFINS</dt><dd>{{ m(report.taxes.cofinsCents) }}</dd></div>
        <div><dt>{{ t.freight }}</dt><dd>{{ m(report.taxes.freightCents) }}</dd></div>
        <div><dt>{{ t.discount }}</dt><dd>{{ m(report.taxes.discountCents) }}</dd></div>
      </dl>
      <h3>{{ t.byStatus }}</h3>
      <table>
        <thead><tr><th>{{ t.status }}</th><th class="num">{{ t.count }}</th><th class="num">{{ t.value }}</th></tr></thead>
        <tbody>
          <tr v-for="row in report.byStatus" :key="row.status">
            <td>{{ statusLabel(row.status) }}</td><td class="num">{{ row.count }}</td><td class="num">{{ m(row.totalCents) }}</td>
          </tr>
        </tbody>
      </table>
      <h3>{{ t.byCfop }}</h3>
      <table>
        <thead><tr><th>CFOP</th><th class="num">{{ t.itemsShort }}</th><th class="num">ICMS</th><th class="num">{{ t.value }}</th></tr></thead>
        <tbody>
          <tr v-for="row in report.byCfop" :key="row.cfop">
            <td class="mono">{{ row.cfop }}</td><td class="num">{{ row.items }}</td>
            <td class="num">{{ m(row.icmsCents) }}</td><td class="num">{{ m(row.totalCents) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>

  <section v-else-if="tab === 'plans'" class="panel">
    <h2>{{ t.billingTitle }} <InfoTip :text="t.infoPlan" :label="t.billingTitle" /></h2>
    <p class="current">{{ t.currentPlan }}: <strong>{{ planById(plan).name }}</strong>
      · {{ planById(plan).notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</p>
    <ul class="plan-rows">
      <li v-for="p in PLANS" :key="p.id" :class="{ active: p.id === plan }">
        <span>{{ p.name }}</span>
        <span>{{ p.notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</span>
        <strong>{{ p.priceCentsYear === 0 ? t.free : m(p.priceCentsYear) + t.perYear }}</strong>
      </li>
    </ul>
    <p v-if="!anyProvider" class="warn" role="status">{{ t.noProvider }}</p>
    <form class="checkout" @submit.prevent="doCheckout">
      <Picker v-model="chosenPlan" :label="t.plans" :options="planOptions" />
      <Picker v-model="installments" :label="t.installments" :options="installmentOptions" />
      <Picker v-model="provider" :label="t.payWith" :options="providerOptions" />
      <Picker v-model="payMode" :label="t.payFull" :options="payOptions" />
      <label v-if="payMode === 'part'" class="field">
        {{ t.payAmount }}
        <input v-model="payAmount" inputmode="decimal" required>
      </label>
      <button type="submit" class="primary">{{ t.choosePlan }}</button>
    </form>
    <template v-if="subscriptions.length">
      <h3>{{ t.history }}</h3>
      <ul class="subs">
        <li v-for="sub in subscriptions" :key="sub.id">
          <span>{{ planById(sub.plan).name }} · {{ sub.provider }} · {{ sub.installments }}x</span>
          <span>{{ m(sub.paidCents) }} {{ t.paid }} {{ t.of }} {{ m(sub.totalCents) }} · {{ sub.status }}</span>
          <button v-if="sub.paidCents < sub.totalCents" type="button" @click="payRest(sub)">{{ t.payRest }}</button>
        </li>
      </ul>
    </template>
  </section>

  <section v-else class="panel">
    <h2>{{ t.companyTitle }}</h2>
    <form class="company-form" @submit.prevent="submitCompany">
      <label class="field">{{ t.companyName }}<input v-model="companyName" required></label>
      <label class="field">{{ t.companyCnpj }}<input v-model="companyCnpj" inputmode="numeric"></label>
      <div class="field">
        <span>{{ t.companyLogo }}</span>
        <img v-if="logoPreview" :src="logoPreview" alt="" class="preview">
        <img v-else-if="company?.hasLogo && !removeLogo" :src="`/api/companies/${company.id}/logo`" alt="" class="preview">
        <label class="file-btn">
          {{ t.chooseLogo }}
          <input type="file" accept="image/png,image/jpeg,image/webp" class="sr" @change="onLogo">
        </label>
        <button v-if="company?.hasLogo || logoPreview" type="button" class="link"
          @click="removeLogo = true; logoPreview = null; logoFile = null">{{ t.removeLogo }}</button>
      </div>
      <button type="submit" class="primary">{{ company ? t.saveCompany : t.createCompany }}</button>
    </form>
  </section>
</template>

<style scoped>
.panel { display: grid; gap: 16px; align-content: start; }
h2 { margin: 0; font-size: 17px; font-weight: 600; display: flex; align-items: center; gap: 6px; }
h3 { margin: 8px 0 0; font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #5B6472; }
.big { margin: 0; font-size: 24px; font-weight: 600; font-variant-numeric: tabular-nums; }
.big small { font-size: 14px; color: #5B6472; font-weight: 600; }
.taxes { display: grid; grid-template-columns: 1fr 1fr; gap: 0 28px; margin: 0; }
.taxes div { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E1E4EA; font-size: 14px; }
.taxes dt { color: #5B6472; }
.taxes dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th { text-align: left; padding: 8px; background: #F6F7F9; border-bottom: 1px solid #D3D8E0; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #5B6472; }
td { padding: 8px; border-bottom: 1px solid #E1E4EA; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
th.num { text-align: right; }
.mono { font-variant-numeric: tabular-nums; }
.current { margin: 0; color: #3F4754; }
.plan-rows { list-style: none; margin: 0; padding: 0; }
.plan-rows li {
  display: grid; grid-template-columns: 1.2fr 1fr auto; gap: 14px; padding: 13px 12px;
  border-bottom: 1px solid #E1E4EA; font-size: 14px; font-variant-numeric: tabular-nums;
}
.plan-rows li.active { background: #EEF0F3; border-left: 3px solid #4C2A73; font-weight: 600; }
.warn { margin: 0; padding: 12px 14px; background: #FBF3E2; color: #6B4600; border-left: 3px solid #8A5A00; border-radius: 6px; font-size: 14px; line-height: 1.5; }
.checkout, .company-form { display: grid; gap: 14px; max-width: 520px; }
.field { display: grid; gap: 6px; font-size: 13px; font-weight: 600; color: #3F4754; }
.field input {
  min-height: 42px; padding: 0 12px; border: 1px solid #D3D8E0; border-radius: 6px;
  font: inherit; font-size: 16px; background: #FFFFFF; color: #171A21;
}
.field input:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; }
.primary {
  min-height: 42px; border: 0; border-radius: 6px; background: #4C2A73; font-size: 14px; color: #fff;
  font: inherit; font-weight: 600; cursor: pointer; padding: 0 22px; justify-self: start;
}
.primary:hover { background: #3A1F5C; }
.subs { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.subs li { display: flex; gap: 14px; flex-wrap: wrap; align-items: center; padding: 12px; background: #FFFFFF; border: 1px solid #E1E4EA; border-radius: 8px; font-size: 13px; font-variant-numeric: tabular-nums; }
.subs button { min-height: 40px; padding: 0 14px; border-radius: 7px; border: 1px solid #C9B8DE; background: none; color: #4C2A73; font: inherit; font-weight: 600; cursor: pointer; }
.preview { width: 84px; height: 84px; object-fit: contain; border: 1px solid #E1E4EA; border-radius: 10px; background: #fff; }
.file-btn {
  display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 7px;
  border: 1px dashed #D3D8E0; color: #4C2A73; font-weight: 600; cursor: pointer; justify-self: start; background: #FFFFFF;
}
.sr { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; }
.link { border: 0; background: none; color: #9F1239; font: inherit; font-weight: 600; cursor: pointer; justify-self: start; padding: 8px 4px; min-height: 40px; }
</style>
