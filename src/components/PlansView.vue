<script setup lang="ts">
import { computed, ref } from "vue";
import { money, PLANS, planById } from "../../shared/core";
import { t, tag } from "../i18n";
import type { Subscription } from "../api";
import {
  cancelSubscription, checkout, confirmCheckout, downloadReceipt, pendingCheckout, providers, subscriptions,
  subscriptionStatus, user,
} from "../store";
import Combobox from "./Combobox.vue";
import Modal from "./Modal.vue";
import TestPaymentModal from "./TestPaymentModal.vue";

const m = (cents: number) => money(cents, tag.value);
const plan = computed(() => user.value?.plan ?? "free");
const chosenPlan = ref("profissional");
const installments = ref("3");
const provider = ref("mercadopago");
const payMode = ref("full");
const payAmount = ref("");
const form = ref<HTMLFormElement | null>(null);
const cancelling = ref<Subscription | null>(null);
const anyProvider = computed(() => providers.value.stripe || providers.value.mercadopago);
const planOptions = computed(() => PLANS.filter((p) => p.id !== "free")
  .map((p) => ({ value: p.id, label: `${p.name} · ${m(p.priceCentsYear)}${t.value.perYear}` })));
const installmentOptions = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }));
const providerOptions = [{ value: "mercadopago", label: "Mercado Pago" }, { value: "stripe", label: "Stripe" }];
const payOptions = computed(() => [{ value: "full", label: t.value.payFull }, { value: "part", label: t.value.payPart }]);
const due = (s: Subscription) => s.status !== "canceled" && s.paidCents < s.totalCents;

function submit() {
  const payNowCents = payMode.value === "part" ? Math.round(Number(payAmount.value.replace(",", ".")) * 100) : undefined;
  void checkout({ plan: chosenPlan.value, provider: provider.value, installments: Number(installments.value), payNowCents });
}
function change(id: string) {
  chosenPlan.value = id;
  form.value?.scrollIntoView({ block: "center" });
  form.value?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
}
async function confirmCancel() {
  const sub = cancelling.value;
  cancelling.value = null;
  if (sub) await cancelSubscription(sub.id);
}
</script>
<template>
  <section class="plans">
    <h1>{{ t.plansTitle }}</h1>
    <p class="current">{{ user?.name }} · {{ user?.email }}</p>
    <p class="current">{{ t.currentPlan }}: <strong>{{ planById(plan).name }}</strong> · {{ planById(plan).notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</p>
    <ul class="rows">
      <li v-for="p in PLANS" :key="p.id" :class="{ on: p.id === plan }">
        <span class="plan">{{ p.name }}<small>{{ p.notesPerMonth.toLocaleString(tag) }} {{ t.perMonth }}</small></span>
        <strong class="mono">{{ p.priceCentsYear === 0 ? m(0) : m(p.priceCentsYear) + t.perYear }}</strong>
        <span v-if="p.id === plan" class="tag">{{ t.current }}</span>
        <button v-else-if="p.id !== 'free'" type="button" class="btn btn-quiet" :aria-label="`${t.changePlan}: ${p.name}`" @click="change(p.id)">{{ t.changePlan }}</button>
      </li>
    </ul>
    <p v-if="!anyProvider" class="warn" role="status">{{ t.noProvider }}</p>
    <form ref="form" class="checkout" @submit.prevent="submit">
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
          <span>{{ planById(sub.plan).name }} · {{ sub.provider === "stripe" ? "Stripe" : "Mercado Pago" }} · {{ sub.installments }}x · {{ subscriptionStatus(sub.status) }}</span>
          <span class="mono">{{ m(sub.paidCents) }} {{ t.paid }} {{ t.of }} {{ m(sub.totalCents) }}</span>
          <div class="actions">
            <button v-if="due(sub)" type="button" class="btn btn-quiet" @click="checkout({ provider, installments: Number(installments), subscriptionId: sub.id })">{{ t.payRest }}</button>
            <button v-if="sub.paidCents > 0" type="button" class="btn btn-quiet" @click="downloadReceipt(sub)">{{ t.receipt }}</button>
            <button v-if="sub.status !== 'canceled'" type="button" class="btn btn-ghost cancel" @click="cancelling = sub">{{ t.cancelPlan }}</button>
          </div>
        </li>
      </ul>
    </template>
    <Modal v-if="cancelling" :title="t.cancelPlanTitle" alert @close="cancelling = null">
      <p class="body">{{ t.cancelPlanBody }}</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-quiet" data-autofocus @click="cancelling = null">{{ t.keepPlan }}</button>
        <button type="button" class="btn btn-danger" @click="confirmCancel">{{ t.cancelPlanConfirm }}</button>
      </div>
    </Modal>
    <TestPaymentModal v-if="pendingCheckout" :provider="pendingCheckout.provider" @close="pendingCheckout = null" @confirm="confirmCheckout" />
  </section>
</template>
<style scoped>
.plans { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; gap: 16px; align-content: start; padding: 24px 28px 40px; max-width: 760px; }
h2 { font-size: 20px; margin-top: 8px; }
.current { color: var(--muted); overflow-wrap: anywhere; }
.current strong { color: var(--ink); }
.rows { list-style: none; margin: 0; padding: 0; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.rows li { display: grid; grid-template-columns: 1fr auto 200px; gap: 14px; align-items: center; padding: 13px 16px; border-bottom: 1px solid var(--line-soft); }
.rows li:last-child { border-bottom: 0; }
.rows li.on { background: var(--accent-tint); box-shadow: inset 3px 0 0 var(--accent); }
.plan { display: grid; font-weight: 600; }
.plan small { color: var(--muted); font-weight: 400; }
.tag { justify-self: center; font-weight: 600; color: var(--accent); }
.rows.subs li { grid-template-columns: minmax(0, 1fr); gap: 6px; }
.actions, .modal-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.modal-actions { justify-content: flex-end; }
.body { color: var(--muted); margin-bottom: 18px; }
.cancel { color: var(--danger); }
.warn { padding: 12px 14px; background: var(--surface); border: 1px solid var(--line); border-left: 3px solid var(--warn); border-radius: var(--r); color: #5c3b00; }
.checkout { display: grid; gap: 14px; padding: 20px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.checkout > .btn { justify-self: start; }
@media (max-width: 760px) {
  .plans { padding: 16px 14px 32px; }
  .rows li { grid-template-columns: 1fr auto; }
  .rows li > .btn, .rows li > .tag { grid-column: 1 / -1; justify-self: start; }
  .subs li > .actions { justify-content: flex-start; }
}
</style>
