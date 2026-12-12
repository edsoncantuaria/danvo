<script setup lang="ts">
import { computed } from "vue";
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
          <p>{{ data.emit.address }} · {{ data.emit.city }}/{{ data.emit.uf }} · CEP {{ data.emit.cep }}</p>
          <p>CNPJ {{ formatDoc(data.emit.doc) }}<span v-if="data.emit.ie"> · IE {{ data.emit.ie }}</span></p>
        </div>
      </div>
      <Stamp :status="data.status" :label="statusLabel" :protocol="data.protocol || undefined" />
    </header>

    <section class="key-band">
      <div>
        <p class="label">{{ t.accessKey }} · {{ data.chaveValid ? "✓ " + t.keyValid : "✕ " + t.keyInvalid }}</p>
        <p class="chave">{{ formatChave(data.chave) }}</p>
        <p class="proto" v-if="data.protocol">
          {{ t.protocol }} {{ data.protocol }}<span v-if="data.protocolReason"> · {{ data.protocolReason }}</span>
        </p>
      </div>
      <Barcode :value="data.chave" />
    </section>

    <section class="meta">
      <p><span>{{ t.nature }}</span><strong>{{ data.nature || "—" }}</strong></p>
      <p><span>{{ t.issued }}</span><strong>{{ issued }}</strong></p>
      <p><span>{{ companyName }}</span><strong>{{ t.sheet }} Nº {{ data.numero }}</strong></p>
    </section>

    <section class="parties">
      <div>
        <h3>{{ t.emitter }}</h3>
        <p class="party-name">{{ data.emit.name }}</p>
        <p>{{ formatDoc(data.emit.doc) }} · {{ data.emit.city }}/{{ data.emit.uf }}</p>
        <p v-if="data.emit.phone">{{ data.emit.phone }}</p>
      </div>
      <div>
        <h3>{{ t.recipient }}</h3>
        <p class="party-name">{{ data.dest.name || "—" }}</p>
        <p>{{ formatDoc(data.dest.doc) }}<span v-if="data.dest.ie"> · IE {{ data.dest.ie }}</span></p>
        <p>{{ data.dest.address }} · {{ data.dest.city }}/{{ data.dest.uf }}</p>
        <p v-if="data.dest.email">{{ data.dest.email }}</p>
      </div>
    </section>

    <section>
      <h3>{{ t.items }}</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{{ t.code }}</th><th>{{ t.description }}</th><th>NCM</th><th>CFOP</th>
              <th class="num">{{ t.qty }}</th><th class="num">{{ t.unitPrice }}</th>
              <th class="num">ICMS</th><th class="num">IPI</th><th class="num">PIS</th><th class="num">COFINS</th>
              <th class="num">{{ t.total }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data.items" :key="item.n">
              <td class="mono">{{ item.code }}</td>
              <td>{{ item.description }}</td>
              <td class="mono">{{ item.ncm }}</td>
              <td class="mono">{{ item.cfop }}</td>
              <td class="num">{{ qty(item.qty) }} {{ item.unit }}</td>
              <td class="num">{{ m(item.unitPriceCents) }}</td>
              <td class="num">{{ m(item.icmsCents) }}<small v-if="item.icmsRate"> {{ item.icmsRate }}%</small></td>
              <td class="num">{{ m(item.ipiCents) }}</td>
              <td class="num">{{ m(item.pisCents) }}</td>
              <td class="num">{{ m(item.cofinsCents) }}</td>
              <td class="num strong">{{ m(item.totalCents) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="totals">
      <h3>{{ t.taxes }}</h3>
      <dl>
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
    </section>

    <section v-if="data.duplicates.length" class="dups">
      <h3>{{ t.duplicates }}</h3>
      <ul>
        <li v-for="dup in data.duplicates" :key="dup.n">
          <span class="mono">{{ dup.n }}</span><span>{{ t.due }} {{ day(dup.due) }}</span><strong>{{ m(dup.valueCents) }}</strong>
        </li>
      </ul>
      <p v-if="data.payment" class="pay">{{ paymentNames[data.payment] ?? data.payment }}</p>
    </section>

    <section class="transport">
      <h3>{{ t.transport }}</h3>
      <p>
        <span v-if="data.transport.carrier">{{ t.carrier }}: {{ data.transport.carrier }} ({{ formatDoc(data.transport.carrierDoc) }}) · </span>
        <span v-if="data.transport.plate">{{ t.plate }} {{ data.transport.plate }}/{{ data.transport.uf }} · </span>
        <span v-if="data.transport.volumes">{{ t.volumes }} {{ data.transport.volumes }} · </span>
        <span v-if="data.transport.grossKg">{{ data.transport.grossKg }} kg · </span>
        {{ t.freight }}: {{ freightNames[data.transport.mode] ?? data.transport.mode }}
      </p>
    </section>

    <section v-if="data.additionalInfo || data.taxInfo" class="additional">
      <h3>{{ t.additional }}</h3>
      <p v-if="data.additionalInfo">{{ data.additionalInfo }}</p>
      <p v-if="data.taxInfo">{{ data.taxInfo }}</p>
    </section>

    <section v-if="events.length" class="events">
      <h3>{{ t.events }}</h3>
      <ul>
        <li v-for="ev in events" :key="ev.id">
          <strong>{{ ev.typeName }}</strong>
          <span>{{ ev.at ? new Date(ev.at).toLocaleString(tag) : "" }}</span>
          <span v-if="ev.protocol">{{ t.protocol }} {{ ev.protocol }}</span>
          <p v-if="ev.correction">{{ ev.correction }}</p>
          <p v-else-if="ev.reason">{{ ev.reason }}</p>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.sheet {
  position: relative; background: #F8F7FA; color: #17121D; border: 1px solid #CFC8DA;
  border-radius: 4px 12px 12px 4px; padding: 22px 22px 22px 34px;
  box-shadow: 0 14px 34px rgb(39 11 56 / .16);
}
.sheet::before {
  content: ""; position: absolute; left: 10px; top: 12px; bottom: 12px; width: 8px;
  background-image: radial-gradient(circle, #ECE9EF 3.2px, transparent 3.6px);
  background-size: 8px 18px; background-repeat: repeat-y;
  border-right: 1px dashed #CFC8DA; padding-right: 6px;
}
.sheet-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
.emit { display: flex; gap: 14px; align-items: flex-start; min-width: 0; }
.logo { width: 56px; height: 56px; object-fit: contain; border: 1px solid #E3DCEC; border-radius: 8px; background: #fff; }
.danfe { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: .12em; color: #5B2A86; text-transform: uppercase; }
.emit h2 { margin: 4px 0; font-size: 21px; line-height: 1.2; }
.emit p { margin: 2px 0; color: #554A63; font-size: 13px; }
.key-band {
  margin-top: 18px; padding: 14px 16px; background: #270B38; color: #F8F7FA; border-radius: 8px;
  display: flex; justify-content: space-between; gap: 18px; align-items: center; flex-wrap: wrap;
}
.key-band .label { margin: 0; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #FF7A9E; font-weight: 700; }
.chave { margin: 6px 0 2px; font-size: 14.5px; font-weight: 600; letter-spacing: .04em; font-variant-numeric: tabular-nums; word-break: break-all; }
.proto { margin: 2px 0 0; font-size: 12px; color: #D9CDE8; font-variant-numeric: tabular-nums; }
.key-band :deep(.barcode) { background: #F8F7FA; padding: 6px 10px; border-radius: 4px; width: 252px; max-width: 100%; }
.meta { display: flex; gap: 28px; flex-wrap: wrap; padding: 14px 0; border-bottom: 2px solid #17121D; }
.meta p { margin: 0; display: grid; gap: 2px; }
.meta span { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #554A63; font-weight: 700; }
.meta strong { font-size: 14px; font-variant-numeric: tabular-nums; }
.parties { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 16px 0; border-bottom: 1px solid #E3DCEC; }
.parties h3, section h3 { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: .1em; color: #5B2A86; }
.parties p { margin: 2px 0; font-size: 13px; color: #3A3542; }
.party-name { font-weight: 700; color: #17121D !important; font-size: 15px !important; }
section { padding-top: 16px; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th { text-align: left; padding: 7px 5px; border-bottom: 2px solid #17121D; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #554A63; white-space: nowrap; }
td { padding: 7px 5px; border-bottom: 1px solid #E3DCEC; vertical-align: top; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
th.num { text-align: right; }
.mono { font-variant-numeric: tabular-nums; white-space: nowrap; }
.strong { font-weight: 700; }
.totals dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 24px; margin: 0; }
.totals dl div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid #E3DCEC; font-size: 13px; }
.totals dt { color: #554A63; }
.totals dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.totals .grand { border-bottom: 3px double #5B2A86; font-size: 16px; }
.totals .grand dt { color: #17121D; font-weight: 700; }
.totals .grand dd { color: #5B2A86; }
.dups ul, .events ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.dups li { display: flex; gap: 18px; justify-content: space-between; padding: 8px 12px; background: #EDE6F5; border-radius: 6px; font-size: 13px; font-variant-numeric: tabular-nums; }
.pay { color: #554A63; font-size: 13px; }
.transport p, .additional p { margin: 0; font-size: 13px; color: #3A3542; line-height: 1.55; }
.events li { padding: 10px 12px; border: 1px solid #E3DCEC; border-left: 4px solid #A4133C; border-radius: 6px; font-size: 13px; display: flex; gap: 14px; flex-wrap: wrap; }
.events li p { margin: 0; width: 100%; color: #554A63; }
@media (max-width: 640px) {
  .sheet { padding: 18px 14px 18px 28px; }
  .parties { grid-template-columns: 1fr; }
  .chave { font-size: 13px; }
}
@media print {
  .sheet { box-shadow: none; border: 0; padding: 0 0 0 24px; }
  .key-band { background: #fff; color: #17121D; border: 1.5px solid #17121D; }
  .key-band .label { color: #17121D; }
  .proto { color: #3A3542; }
}
</style>
