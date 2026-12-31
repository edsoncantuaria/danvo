<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { formatDoc, money } from "../../shared/core";
import type { NoteData } from "../../shared/core";
import type { NoteEvent } from "../api";
import { fill, t, tag } from "../i18n";
import Barcode from "./Barcode.vue";
import ChaveDecoder from "./ChaveDecoder.vue";
import StatusMark from "./StatusMark.vue";

const props = withDefaults(defineProps<{
  data: NoteData; events: NoteEvent[]; companyName: string; logoUrl: string | null; sweep?: boolean;
}>(), { sweep: true });

type SheetTab = "items" | "taxes" | "fiscal";
const tab = ref<SheetTab>("items");
watch(() => props.data.chave, () => { tab.value = "items"; });
const tabs = computed<{ id: SheetTab; label: string }[]>(() => [
  { id: "items", label: t.value.tabItems }, { id: "taxes", label: t.value.tabTaxes }, { id: "fiscal", label: t.value.tabFiscal },
]);
function onTabKey(e: KeyboardEvent) {
  const at = tabs.value.findIndex((x) => x.id === tab.value);
  const next = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : -1;
  const target = tabs.value[(next + tabs.value.length) % tabs.value.length];
  if (next < 0 || !target) return;
  tab.value = target.id;
  (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`#tab-${target.id}`)?.focus();
}

const issued = computed(() => props.data.issuedAt ? new Date(props.data.issuedAt).toLocaleString(tag.value) : "—");
const m = (cents: number) => money(cents, tag.value);
const qty = (n: number) => n.toLocaleString(tag.value, { maximumFractionDigits: 4 });
const day = (iso: string) => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(tag.value) : "—";
const paymentNames = computed<Record<string, string>>(() => ({
  "01": t.value.payCash, "03": t.value.payCredit, "04": t.value.payDebit, "15": t.value.payBoleto, "17": t.value.payPix, "90": t.value.payNone,
}));
const freightNames = computed<Record<string, string>>(() => ({
  "0": t.value.frIssuer, "1": t.value.frRecipient, "2": t.value.frThird, "3": t.value.frOwnIssuer, "4": t.value.frOwnRecipient, "9": t.value.frNone,
}));
function eventName(type: string): string {
  const map: Record<string, string> = { "110110": t.value.evCorrection, "110111": t.value.evCancel, "110112": t.value.evCancelSub };
  return map[type] ?? fill(t.value.evOther, { type });
}
const taxRows = computed(() => {
  const x = props.data.totals;
  return [
    [t.value.products, x.productsCents], [t.value.icmsBase, x.icmsBaseCents], ["ICMS", x.icmsCents], ["IPI", x.ipiCents],
    ["PIS", x.pisCents], ["COFINS", x.cofinsCents], [t.value.freight, x.freightCents], [t.value.insurance, x.insuranceCents],
    [t.value.discount, x.discountCents], [t.value.other, x.otherCents], [t.value.taxTotal, x.taxCents],
  ] as [string, number][];
});
</script>

<template>
  <article class="sheet" :aria-label="`NF-e ${data.numero}`">
    <header class="top">
      <div class="who">
        <img v-if="logoUrl" :src="logoUrl" alt="" class="logo">
        <div class="ids">
          <p class="kind mono">NF-e {{ data.model }} · {{ t.serie }} {{ data.serie }} · Nº {{ data.numero }}</p>
          <h2>{{ data.emit.name }}</h2>
        </div>
      </div>
      <StatusMark :status="data.status" />
    </header>

    <section class="parties">
      <div>
        <h3>{{ t.emitter }}</h3>
        <p class="name">{{ data.emit.name }}</p>
        <p class="sub mono">{{ formatDoc(data.emit.doc) }}</p>
        <p class="sub">{{ data.emit.city }}/{{ data.emit.uf }}</p>
      </div>
      <div>
        <h3>{{ t.recipient }}</h3>
        <p class="name">{{ data.dest.name || "—" }}</p>
        <p class="sub mono">{{ formatDoc(data.dest.doc) }}</p>
        <p v-if="data.dest.city" class="sub">{{ data.dest.city }}/{{ data.dest.uf }}</p>
      </div>
      <div class="total">
        <h3>{{ t.noteTotal }}</h3>
        <p class="grand mono">{{ m(data.totals.totalCents) }}</p>
        <p class="sub">{{ t.issued }} {{ issued }}</p>
      </div>
    </section>

    <ChaveDecoder :chave="data.chave" :sweep="sweep" class="decoder" />

    <div class="tabs" role="tablist" :aria-label="t.sheetTabs" @keydown="onTabKey">
      <button v-for="x in tabs" :id="`tab-${x.id}`" :key="x.id" type="button" role="tab" :aria-selected="tab === x.id"
        :aria-controls="`panel-${x.id}`" :tabindex="tab === x.id ? 0 : -1" :class="{ on: tab === x.id }" @click="tab = x.id">{{ x.label }}</button>
    </div>

    <section v-show="tab === 'items'" id="panel-items" role="tabpanel" aria-labelledby="tab-items" class="panel">
      <div class="scroll">
        <table class="tbl stack">
          <thead><tr>
            <th>{{ t.description }}</th><th class="num">{{ t.qty }}</th><th class="num">{{ t.unitPrice }}</th><th class="num">ICMS</th><th class="num">{{ t.total }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.n">
              <td class="lead">{{ item.description }}<small class="meta mono">{{ item.code }} · NCM {{ item.ncm }} · CFOP {{ item.cfop }}</small></td>
              <td class="num" :data-label="t.qty">{{ qty(item.qty) }} {{ item.unit }}</td>
              <td class="num" :data-label="t.unitPrice">{{ m(item.unitPriceCents) }}</td>
              <td class="num" data-label="ICMS">{{ m(item.icmsCents) }}<small v-if="item.icmsRate" class="meta">{{ item.icmsRate }}%</small></td>
              <td class="num" :data-label="t.total"><strong>{{ m(item.totalCents) }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-show="tab === 'taxes'" id="panel-taxes" role="tabpanel" aria-labelledby="tab-taxes" class="panel">
      <dl class="totals">
        <div v-for="[label, cents] in taxRows" :key="label"><dt>{{ label }}</dt><dd class="mono">{{ m(cents) }}</dd></div>
        <div class="grand-row"><dt>{{ t.noteTotal }}</dt><dd class="mono">{{ m(data.totals.totalCents) }}</dd></div>
      </dl>
      <div class="scroll">
        <table class="tbl stack">
          <thead><tr><th>{{ t.description }}</th><th class="num">ICMS</th><th class="num">IPI</th><th class="num">PIS</th><th class="num">COFINS</th></tr></thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.n">
              <td class="lead">{{ item.description }}<small class="meta mono">{{ item.code }}</small></td>
              <td class="num" data-label="ICMS">{{ m(item.icmsCents) }}<small v-if="item.icmsRate" class="meta">{{ item.icmsRate }}%</small></td>
              <td class="num" data-label="IPI">{{ m(item.ipiCents) }}</td><td class="num" data-label="PIS">{{ m(item.pisCents) }}</td><td class="num" data-label="COFINS">{{ m(item.cofinsCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-show="tab === 'fiscal'" id="panel-fiscal" role="tabpanel" aria-labelledby="tab-fiscal" class="panel fiscal">
      <div class="proto">
        <div>
          <h3>{{ t.protocol }}</h3>
          <p v-if="data.protocol" class="mono">{{ data.protocol }}</p>
          <p v-else>—</p>
          <p v-if="data.protocolReason" class="sub">{{ data.protocolReason }}</p>
          <p class="sub">{{ t.nature }}: {{ data.nature || "—" }}</p>
          <p v-if="companyName" class="sub">{{ companyName }}</p>
        </div>
        <Barcode :value="data.chave" />
      </div>
      <div class="two">
        <div>
          <h3>{{ t.emitter }}</h3>
          <p class="name">{{ data.emit.name }}</p>
          <p class="sub">{{ data.emit.address }} · {{ data.emit.city }}/{{ data.emit.uf }} · CEP {{ data.emit.cep }}</p>
          <p class="sub mono">CNPJ {{ formatDoc(data.emit.doc) }}<span v-if="data.emit.ie"> · IE {{ data.emit.ie }}</span></p>
          <p v-if="data.emit.phone" class="sub">{{ data.emit.phone }}</p>
        </div>
        <div>
          <h3>{{ t.recipient }}</h3>
          <p class="name">{{ data.dest.name || "—" }}</p>
          <p class="sub mono">{{ formatDoc(data.dest.doc) }}<span v-if="data.dest.ie"> · IE {{ data.dest.ie }}</span></p>
          <p class="sub">{{ data.dest.address }} · {{ data.dest.city }}/{{ data.dest.uf }}</p>
          <p v-if="data.dest.email" class="sub">{{ data.dest.email }}</p>
        </div>
      </div>
      <div v-if="data.duplicates.length">
        <h3>{{ t.duplicates }}</h3>
        <ul class="rows">
          <li v-for="dup in data.duplicates" :key="dup.n"><span class="mono">{{ dup.n }}</span><span>{{ t.due }} {{ day(dup.due) }}</span><strong class="mono">{{ m(dup.valueCents) }}</strong></li>
        </ul>
        <p v-if="data.payment" class="sub">{{ paymentNames[data.payment] ?? data.payment }}</p>
      </div>
      <div>
        <h3>{{ t.transport }}</h3>
        <p class="sub">
          <span v-if="data.transport.carrier">{{ t.carrier }}: {{ data.transport.carrier }} ({{ formatDoc(data.transport.carrierDoc) }}) · </span>
          <span v-if="data.transport.plate">{{ t.plate }} {{ data.transport.plate }}/{{ data.transport.uf }} · </span>
          <span v-if="data.transport.volumes">{{ t.volumes }} {{ data.transport.volumes }} · </span>
          <span v-if="data.transport.grossKg">{{ data.transport.grossKg }} kg · </span>
          {{ t.freight }}: {{ freightNames[data.transport.mode] ?? data.transport.mode }}
        </p>
      </div>
      <div v-if="data.additionalInfo || data.taxInfo">
        <h3>{{ t.additional }}</h3>
        <p v-if="data.additionalInfo" class="sub">{{ data.additionalInfo }}</p>
        <p v-if="data.taxInfo" class="sub">{{ data.taxInfo }}</p>
      </div>
      <div v-if="events.length">
        <h3>{{ t.events }}</h3>
        <ul class="rows events">
          <li v-for="ev in events" :key="ev.id">
            <strong>{{ eventName(ev.type) }}</strong>
            <span>{{ ev.at ? new Date(ev.at).toLocaleString(tag) : "" }}</span>
            <span v-if="ev.protocol" class="mono">{{ t.protocol }} {{ ev.protocol }}</span>
            <p v-if="ev.correction || ev.reason" class="sub">{{ ev.correction || ev.reason }}</p>
          </li>
        </ul>
      </div>
    </section>
  </article>
</template>

<style scoped>
.sheet { display: grid; gap: 20px; background: var(--surface); padding: 22px 24px 26px; border-top: 4px solid var(--accent); }
.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.who { display: flex; gap: 14px; align-items: center; min-width: 0; }
.logo { width: 44px; height: 44px; object-fit: contain; border: 1px solid var(--line-soft); border-radius: var(--r-sm); background: #fff; }
.kind { font-size: 12.5px; color: var(--muted); }
h2 { font-size: 24px; line-height: 1.3; overflow-wrap: anywhere; }
h3 { font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); margin-bottom: 4px; }
.parties { display: grid; grid-template-columns: 1fr 1fr auto; gap: 24px; padding-bottom: 18px; border-bottom: 1px solid var(--line-soft); }
.name { font-weight: 600; }
.sub { color: var(--muted); font-size: 13.5px; overflow-wrap: anywhere; }
.total { text-align: right; }
.grand { font-size: 24px; font-weight: 600; letter-spacing: -0.01em; }
.tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin-bottom: -8px; }
.tabs button { min-height: 44px; padding: 0 16px; border: 0; background: none; font-weight: 500; color: var(--muted); border-bottom: 2px solid transparent; margin-bottom: -1px; }
.tabs button:hover { color: var(--ink); }
.tabs button.on { color: var(--accent); font-weight: 600; border-bottom-color: var(--accent); }
.panel { display: grid; gap: 20px; animation: swap var(--t-mid) var(--ease); min-width: 0; }
@keyframes swap { from { opacity: 0; transform: translateY(4px); } }
.scroll { overflow-x: auto; border: 1px solid var(--line-soft); border-radius: var(--r); }
.meta { display: block; color: var(--muted); font-size: 12px; font-weight: 400; margin-top: 2px; }
.totals { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; margin: 0; }
.totals div { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--line-soft); }
.totals dt { color: var(--muted); }
.totals dd { margin: 0; font-weight: 600; }
.grand-row dt, .grand-row dd { color: var(--accent); font-weight: 600; }
.proto { display: grid; grid-template-columns: 1fr minmax(0, 360px); gap: 24px; align-items: center; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.rows { list-style: none; margin: 0; padding: 0; }
.rows li { display: flex; flex-wrap: wrap; gap: 4px 16px; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid var(--line-soft); }
.events li { justify-content: flex-start; }
.events li p { flex-basis: 100%; }
@media (max-width: 760px) {
  .sheet { padding: 16px 16px 24px; grid-template-columns: minmax(0, 1fr); }
  .scroll { overflow: visible; }
  .tbl.stack td.num .meta { flex-basis: 100%; }
  .parties { grid-template-columns: 1fr; gap: 14px; }
  .total { text-align: left; }
  .proto, .two, .totals { grid-template-columns: 1fr; }
  .top { flex-direction: column; }
}
@media print {
  .tabs { display: none; }
  .panel { display: grid !important; break-inside: avoid; }
  .decoder :deep(.hint) { display: none; }
}
</style>
