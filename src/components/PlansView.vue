<script setup lang="ts">
import { computed, ref } from "vue";
import { money, PLANS, planById } from "../../shared/core";
import { t, tag } from "../i18n";
import { checkout, providers, subscriptions, user } from "../store";
import Combobox from "./Combobox.vue";

const m = (cents: number) => money(cents, tag.value);
const plan = computed(() => user.value?.plan ?? "free");
const chosenPlan = ref("profissional");
const installments = ref("3");
const provider = ref("mercadopago");
const payMode = ref("full");
const payAmount = ref("");
const anyProvider = computed(() => providers.value.stripe || providers.value.mercadopago);
const planOptions = computed(() => PLANS.filter((p) => p.id !== "free")
  .map((p) => ({ value: p.id, label: `${p.name} · ${m(p.priceCentsYear)}${t.value.perYear}` })));
const installmentOptions = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }));
const providerOptions = [{ value: "mercadopago", label: "Mercado Pago" }, { value: "stripe", label: "Stripe" }];
const payOptions = computed(() => [{ value: "full", label: t.value.payFull }, { value: "part", label: t.value.payPart }]);

function submit() {
  const payNowCents = payMode.value === "part" ? Math.round(Number(payAmount.value.replace(",", ".")) * 100) : undefined;
  void checkout({ plan: chosenPlan.value, provider: provider.value, installments: Number(installments.value), payNowCents });
}
</script>
<template>
  <section class="plans">
    <h1>{{ t.plansTitle }}</h1>
    <p class="current">{{ t.currentPlan }}: <strong>{{ planById(plan).name }}</strong> · {{ planById(plan).notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</p>
    <ul class="rows">
      <li v-for="p in PLANS" :key="p.id" :class="{ on: p.id === plan }">
        <span>{{ p.name }}</span>
        <span class="mono">{{ p.notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</span>
        <strong class="mono">{{ p.priceCentsYear === 0 ? t.free : m(p.priceCentsYear) + t.perYear }}</strong>
      </li>
    </ul>
    <p v-if="!anyProvider" class="warn" role="status">{{ t.noProvider }}</p>
    <form class="checkout" @submit.prevent="submit">
      <Combobox v-model="chosenPlan" :options="planOptions" :label="t.planField" show-label />
      <Combobox v-model="installments" :options="installmentOptions" :label="t.installments" show-label />
      <Combobox v-model="provider" :options="providerOptions" :label="t.payWith" show-label />
      <Combobox v-model="payMode" :options="payOptions" :label="t.payMode" show-label />
      <label v-if="payMode === 'part'" class="field"><span>{{ t.payAmount }}</span>
        <input v-model="payAmount" class="input mono" inputmode="decimal" required></label>
      <button type="submit" class="btn btn-primary">{{ t.subscribeNow }}</button>
    </form>
    <template v-if="subscriptions.length">
      <h2>{{ t.history }}</h2>
      <ul class="rows subs">
        <li v-for="sub in subscriptions" :key="sub.id">
          <span>{{ planById(sub.plan).name }} · {{ sub.provider }} · {{ sub.installments }}x</span>
          <span class="mono">{{ m(sub.paidCents) }} {{ t.paid }} {{ t.of }} {{ m(sub.totalCents) }} · {{ sub.status }}</span>
          <button v-if="sub.paidCents < sub.totalCents" type="button" class="btn btn-quiet" @click="checkout({ provider, installments: Number(installments), subscriptionId: sub.id })">{{ t.payRest }}</button>
        </li>
      </ul>
    </template>
  </section>
</template>
<style scoped>
.plans { display: grid; gap: 16px; align-content: start; padding: 24px 28px 40px; max-width: 760px; }
h1 { font-size: 22px; letter-spacing: -0.01em; }
h2 { font-size: 16px; margin-top: 8px; }
.current { color: var(--muted); }
.current strong { color: var(--ink); }
.rows { list-style: none; margin: 0; padding: 0; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.rows li { display: grid; grid-template-columns: 1.2fr 1fr auto; gap: 14px; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--line-soft); }
.rows li:last-child { border-bottom: 0; }
.rows li.on { background: var(--wine-tint); box-shadow: inset 3px 0 0 var(--wine); font-weight: 600; }
.subs li { grid-template-columns: 1fr; gap: 6px; }
.warn { padding: 12px 14px; background: var(--surface); border: 1px solid var(--line); border-left: 3px solid var(--warn); border-radius: var(--r); color: #5c3b00; }
.checkout { display: grid; gap: 14px; padding: 20px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.checkout .btn { justify-self: start; }
@media (max-width: 760px) { .plans { padding: 16px 14px 32px; } .rows li { grid-template-columns: 1fr auto; } .rows li span:nth-child(2) { display: none; } }
</style>
