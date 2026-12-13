<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { formatChave, formatDoc, money } from "../../shared/core";
import type { NoteData } from "../../shared/core";
import type { Dict } from "../i18n";
import type { NoteEvent } from "../api";
import Barcode from "./Barcode.vue";
import Stamp from "./Stamp.vue";

const props = defineProps<{
  data: NoteData; events: NoteEvent[]; t: Dict; tag: string;
  companyName: string; logoUrl: string | null; statusLabel: string;
}>();

type Section = "items" | "taxes" | "fiscal";
const section = ref<Section>("items");
watch(() => props.data.chave, () => { section.value = "items"; });

const issued = computed(() => props.data.issuedAt
  ? new Date(props.data.issuedAt).toLocaleString(props.tag) : "—");
const m = (cents: number) => money(cents, props.tag);
const qty = (n: number) => n.toLocaleString(props.tag, { maximumFractionDigits: 4 });
const day = (iso: string) => iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString(props.tag) : "—";
const paymentNames: Record<string, string> = {
  "01": "Dinheiro", "03": "Cartão de crédito", "04": "Cartão de débito", "15": "Boleto", "17": "Pix", "90": "Sem pagamento",
};
const freightNames: Record<string, string> = {
  "0": "Emitente", "1": "Destinatário", "2": "Terceiros", "3": "Próprio emitente", "4": "Próprio destinatário", "9": "Sem frete",
};
</script>

<template>
  <article class="sheet" aria-label="DANFE">
    <header class="sheet-head">
      <div class="emit">
        <img v-if="logoUrl" :src="logoUrl" alt="" class="logo">
        <div>
          <p class="danfe">DANFE · NF-e {{ data.model }} · {{ t.serie }} {{ data.serie }} · Nº {{ data.numero }}</p>
          <h2>{{ data.emit.name }}</h2>
        </div>
      </div>
      <Stamp :status="data.status" :label="statusLabel" />
    </header>

    <section class="summary">
      <div>
        <h3>{{ t.emitter }}</h3>
        <p class="party-name">{{ data.emit.name }}</p>
        <p>{{ formatDoc(data.emit.doc) }} · {{ data.emit.city }}/{{ data.emit.uf }}</p>
      </div>
      <div>
        <h3>{{ t.recipient }}</h3>
        <p class="party-name">{{ data.dest.name || "—" }}</p>
        <p>{{ formatDoc(data.dest.doc) }}<span v-if="data.dest.city"> · {{ data.dest.city }}/{{ data.dest.uf }}</span></p>
      </div>
      <div class="summary-total">
        <h3>{{ t.noteTotal }}</h3>
        <p class="grand-value">{{ m(data.totals.totalCents) }}</p>
        <p>{{ t.issued }} {{ issued }}</p>
      </div>
    </section>

    <p class="key-line">
      <span class="key-label">{{ t.accessKey }} · {{ data.chaveValid ? "✓ " + t.keyValid : "✕ " + t.keyInvalid }}</span>
      <span class="chave">{{ formatChave(data.chave) }}</span>
    </p>

    <nav class="sheet-tabs" :aria-label="t.sheet">
      <button type="button" :class="{ active: section === 'items' }" @click="section = 'items'">{{ t.itemsShort }}</button>
      <button type="button" :class="{ active: section === 'taxes' }" @click="section = 'taxes'">{{ t.taxesShort }}</button>
      <button type="button" :class="{ active: section === 'fiscal' }" @click="section = 'fiscal'">{{ t.fiscal }}</button>
    </nav>

    <section v-show="section === 'items'" class="tab-panel">
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{{ t.description }}</th>
              <th class="num">{{ t.qty }}</th>
              <th class="num">{{ t.unitPrice }}</th>
              <th class="num">ICMS</th>
              <th class="num">{{ t.total }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.n">
              <td>
                {{ item.description }}
                <small class="item-meta">{{ item.code }} · NCM {{ item.ncm }} · CFOP {{ item.cfop }}</small>
              </td>
              <td class="num">{{ qty(item.qty) }} {{ item.unit }}</td>
              <td class="num">{{ m(item.unitPriceCents) }}</td>
              <td class="num">{{ m(item.icmsCents) }}<small v-if="item.icmsRate" class="rate">{{ item.icmsRate }}%</small></td>
              <td class="num strong">{{ m(item.totalCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-show="section === 'taxes'" class="tab-panel">
      <dl class="totals">
        <div><dt>{{ t.products }}</dt><dd>{{ m(data.totals.productsCents) }}</dd></div>
        <div><dt>{{ t.icmsBase }}</dt><dd>{{ m(data.totals.icmsBaseCents) }}</dd></div>
        <div><dt>ICMS</dt><dd>{{ m(data.totals.icmsCents) }}</dd></div>
        <div><dt>IPI</dt><dd>{{ m(data.totals.ipiCents) }}</dd></div>
        <div><dt>PIS</dt><dd>{{ m(data.totals.pisCents) }}</dd></div>
        <div><dt>COFINS</dt><dd>{{ m(data.totals.cofinsCents) }}</dd></div>
        <div><dt>{{ t.freight }}</dt><dd>{{ m(data.totals.freightCents) }}</dd></div>
        <div><dt>{{ t.insurance }}</dt><dd>{{ m(data.totals.insuranceCents) }}</dd></div>
        <div><dt>{{ t.discount }}</dt><dd>{{ m(data.totals.discountCents) }}</dd></div>
        <div><dt>{{ t.other }}</dt><dd>{{ m(data.totals.otherCents) }}</dd></div>
        <div><dt>{{ t.taxTotal }}</dt><dd>{{ m(data.totals.taxCents) }}</dd></div>
        <div class="grand"><dt>{{ t.noteTotal }}</dt><dd>{{ m(data.totals.totalCents) }}</dd></div>
      </dl>
      <h3 class="sub-head">{{ t.itemsShort }}</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{{ t.description }}</th>
              <th class="num">ICMS</th><th class="num">IPI</th>
              <th class="num">PIS</th><th class="num">COFINS</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.n">
              <td>{{ item.description }}<small class="item-meta">{{ item.code }}</small></td>
              <td class="num">{{ m(item.icmsCents) }}<small v-if="item.icmsRate" class="rate">{{ item.icmsRate }}%</small></td>
              <td class="num">{{ m(item.ipiCents) }}</td>
              <td class="num">{{ m(item.pisCents) }}</td>
              <td class="num">{{ m(item.cofinsCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-show="section === 'fiscal'" class="tab-panel fiscal">
      <div class="barcode-row">
        <div>
          <h3>{{ t.protocol }}</h3>
          <p v-if="data.protocol">{{ data.protocol }}<span v-if="data.protocolReason"> · {{ data.protocolReason }}</span></p>
          <p v-else>—</p>
          <p class="muted">{{ t.nature }}: {{ data.nature || "—" }} · {{ companyName }} · {{ t.sheet }} Nº {{ data.numero }}</p>
        </div>
        <Barcode :value="data.chave" />
      </div>

      <div class="parties">
        <div>
          <h3>{{ t.emitter }}</h3>
          <p class="party-name">{{ data.emit.name }}</p>
          <p>{{ data.emit.address }} · {{ data.emit.city }}/{{ data.emit.uf }} · CEP {{ data.emit.cep }}</p>
          <p>CNPJ {{ formatDoc(data.emit.doc) }}<span v-if="data.emit.ie"> · IE {{ data.emit.ie }}</span></p>
          <p v-if="data.emit.phone">{{ data.emit.phone }}</p>
        </div>
        <div>
          <h3>{{ t.recipient }}</h3>
          <p class="party-name">{{ data.dest.name || "—" }}</p>
          <p>{{ formatDoc(data.dest.doc) }}<span v-if="data.dest.ie"> · IE {{ data.dest.ie }}</span></p>
          <p>{{ data.dest.address }} · {{ data.dest.city }}/{{ data.dest.uf }}</p>
          <p v-if="data.dest.email">{{ data.dest.email }}</p>
        </div>
      </div>

      <div v-if="data.duplicates.length">
        <h3>{{ t.duplicates }}</h3>
        <ul class="dups">
          <li v-for="dup in data.duplicates" :key="dup.n">
            <span>{{ dup.n }}</span><span>{{ t.due }} {{ day(dup.due) }}</span><strong>{{ m(dup.valueCents) }}</strong>
          </li>
        </ul>
        <p v-if="data.payment" class="muted">{{ paymentNames[data.payment] ?? data.payment }}</p>
      </div>

      <div>
        <h3>{{ t.transport }}</h3>
        <p>
          <span v-if="data.transport.carrier">{{ t.carrier }}: {{ data.transport.carrier }} ({{ formatDoc(data.transport.carrierDoc) }}) · </span>
          <span v-if="data.transport.plate">{{ t.plate }} {{ data.transport.plate }}/{{ data.transport.uf }} · </span>
          <span v-if="data.transport.volumes">{{ t.volumes }} {{ data.transport.volumes }} · </span>
          <span v-if="data.transport.grossKg">{{ data.transport.grossKg }} kg · </span>
          {{ t.freight }}: {{ freightNames[data.transport.mode] ?? data.transport.mode }}
        </p>
      </div>

      <div v-if="data.additionalInfo || data.taxInfo">
        <h3>{{ t.additional }}</h3>
        <p v-if="data.additionalInfo">{{ data.additionalInfo }}</p>
        <p v-if="data.taxInfo">{{ data.taxInfo }}</p>
      </div>

      <div v-if="events.length">
        <h3>{{ t.events }}</h3>
        <ul class="events">
          <li v-for="ev in events" :key="ev.id">
            <strong>{{ ev.typeName }}</strong>
            <span>{{ ev.at ? new Date(ev.at).toLocaleString(tag) : "" }}</span>
            <span v-if="ev.protocol">{{ t.protocol }} {{ ev.protocol }}</span>
            <p v-if="ev.correction">{{ ev.correction }}</p>
            <p v-else-if="ev.reason">{{ ev.reason }}</p>
          </li>
        </ul>
      </div>
    </section>
  </article>
</template>

<style scoped>
.sheet {
  background: #FFFFFF; color: #1A1D21; border: 1px solid #E3E6EA; border-top: 2px solid #4C2A73;
  border-radius: 6px; padding: 20px 22px;
}
.sheet-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
.emit { display: flex; gap: 14px; align-items: flex-start; min-width: 0; }
.logo { width: 40px; height: 40px; object-fit: contain; border: 1px solid #E3E6EA; border-radius: 5px; background: #fff; }
.danfe { margin: 0; font-size: 11px; font-weight: 600; letter-spacing: .08em; color: #5F6B7A; text-transform: uppercase; }
.emit h2 { margin: 4px 0 0; font-size: 17px; font-weight: 600; line-height: 1.2; }
.summary {
  display: grid; grid-template-columns: 1fr 1fr auto; gap: 20px;
  padding: 16px 0 14px; border-bottom: 1px solid #E3E6EA;
}
.summary h3, .fiscal h3, .sub-head { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #5F6B7A; font-weight: 600; }
.summary p { margin: 2px 0; font-size: 13px; color: #5F6B7A; }
.party-name { font-weight: 600; color: #1A1D21 !important; }
.summary-total { text-align: right; }
.grand-value { font-size: 17px; font-weight: 600; color: #1A1D21 !important; font-variant-numeric: tabular-nums; }
.key-line { display: grid; gap: 2px; margin: 0; padding: 12px 0; border-bottom: 1px solid #E3E6EA; }
.key-label { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #5F6B7A; font-weight: 600; }
.chave { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; font-weight: 500; letter-spacing: .02em; font-variant-numeric: tabular-nums; word-break: break-all; }
.sheet-tabs { display: flex; gap: 2px; border-bottom: 1px solid #E3E6EA; margin-top: 4px; }
.sheet-tabs button {
  min-height: 36px; border: 0; background: transparent; padding: 6px 12px;
  font: inherit; font-size: 13px; font-weight: 500; color: #5F6B7A; cursor: pointer;
}
.sheet-tabs button:hover { color: #1A1D21; }
.sheet-tabs button.active { color: #1A1D21; font-weight: 600; box-shadow: inset 0 -2px 0 #4C2A73; }
.tab-panel { padding-top: 14px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { text-align: left; padding: 7px 6px; background: #F7F8FA; border-bottom: 1px solid #E3E6EA; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #5F6B7A; white-space: nowrap; }
td { padding: 8px 6px; border-bottom: 1px solid #E3E6EA; vertical-align: top; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
th.num { text-align: right; }
.strong { font-weight: 600; }
.item-meta { display: block; margin-top: 2px; font-size: 11px; color: #5F6B7A; font-variant-numeric: tabular-nums; }
.rate { display: block; margin-top: 2px; font-size: 11px; color: #5F6B7A; }
.totals { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; margin: 0 0 18px; }
.totals div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid #E3E6EA; font-size: 13px; }
.totals dt { color: #5F6B7A; }
.totals dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.totals .grand { border-bottom: 1px solid #1A1D21; }
.totals .grand dt { color: #1A1D21; font-weight: 600; }
.fiscal { display: grid; gap: 18px; }
.fiscal p { margin: 2px 0; font-size: 13px; color: #344054; line-height: 1.55; }
.fiscal .muted { color: #5F6B7A; }
.barcode-row { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; flex-wrap: wrap; }
.barcode-row :deep(.barcode) { background: #FFFFFF; border: 1px solid #E3E6EA; padding: 6px 10px; border-radius: 4px; width: 252px; max-width: 100%; }
.parties { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.dups, .events { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.dups li { display: flex; gap: 18px; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E3E6EA; font-size: 13px; font-variant-numeric: tabular-nums; }
.events li { padding: 8px 12px; border: 1px solid #E3E6EA; border-left: 2px solid #B42318; border-radius: 5px; font-size: 13px; display: flex; gap: 14px; flex-wrap: wrap; }
.events li p { margin: 0; width: 100%; color: #5F6B7A; }
@media (max-width: 640px) {
  .sheet { padding: 16px 14px; }
  .summary { grid-template-columns: 1fr; gap: 12px; }
  .summary-total { text-align: left; }
  .parties { grid-template-columns: 1fr; }
  .totals { grid-template-columns: 1fr; }
  table { font-size: 12px; }
  th, td { padding: 7px 3px; }
  .num { white-space: normal; }
  td:first-child { word-break: break-word; }
}
@media print {
  .sheet { border: 0; border-top: 2px solid #4C2A73; padding: 0; }
  .sheet-tabs { display: none; }
  .tab-panel { display: block !important; }
}
</style>
