<script setup lang="ts">
import { FileUp } from "lucide-vue-next";
import { money } from "../../shared/core";
import { t, tag } from "../i18n";
import { filterEmitter, report, section, statusLabel } from "../store";

const m = (cents: number) => money(cents, tag.value);
</script>
<template>
  <section class="report">
    <header>
      <h1>{{ t.reportTitle }}</h1>
      <p class="meta">{{ t.reportScope }}</p>
    </header>
    <div v-if="report && report.count === 0" class="state">
      <h2>{{ t.reportEmptyTitle }}</h2>
      <p>{{ t.reportEmptyBody }}</p>
      <button type="button" class="btn btn-primary" @click="section = 'notes'"><FileUp :size="17" :stroke-width="1.8" />{{ t.goImport }}</button>
    </div>
    <template v-else-if="report">
      <div class="sum">
        <p class="big mono">{{ m(report.taxes.totalCents) }}</p>
        <p class="meta">{{ report.count }} {{ t.count.toLowerCase() }}</p>
      </div>
      <dl class="taxes">
        <div><dt>ICMS</dt><dd class="mono">{{ m(report.taxes.icmsCents) }}</dd></div>
        <div><dt>IPI</dt><dd class="mono">{{ m(report.taxes.ipiCents) }}</dd></div>
        <div><dt>PIS</dt><dd class="mono">{{ m(report.taxes.pisCents) }}</dd></div>
        <div><dt>COFINS</dt><dd class="mono">{{ m(report.taxes.cofinsCents) }}</dd></div>
        <div><dt>{{ t.freight }}</dt><dd class="mono">{{ m(report.taxes.freightCents) }}</dd></div>
        <div><dt>{{ t.discount }}</dt><dd class="mono">{{ m(report.taxes.discountCents) }}</dd></div>
      </dl>
      <div class="grid">
        <div class="card">
          <h2>{{ t.byEmitter }}</h2>
          <table class="tbl">
            <thead><tr><th>{{ t.emitter }}</th><th class="num">{{ t.count }}</th><th class="num">ICMS</th><th class="num">{{ t.value }}</th></tr></thead>
            <tbody>
              <tr v-for="row in report.byEmitter" :key="row.doc">
                <td><button type="button" class="btn-link" @click="filterEmitter(row.doc)">{{ row.name }}</button></td>
                <td class="num">{{ row.count }}</td><td class="num">{{ m(row.icmsCents) }}</td><td class="num">{{ m(row.totalCents) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="card">
          <h2>{{ t.byStatus }}</h2>
          <table class="tbl">
            <thead><tr><th>{{ t.status }}</th><th class="num">{{ t.count }}</th><th class="num">{{ t.value }}</th></tr></thead>
            <tbody>
              <tr v-for="row in report.byStatus" :key="row.status"><td>{{ statusLabel(row.status) }}</td><td class="num">{{ row.count }}</td><td class="num">{{ m(row.totalCents) }}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="card">
          <h2>{{ t.byCfop }}</h2>
          <table class="tbl">
            <thead><tr><th>CFOP</th><th class="num">{{ t.items }}</th><th class="num">ICMS</th><th class="num">{{ t.value }}</th></tr></thead>
            <tbody>
              <tr v-for="row in report.byCfop" :key="row.cfop"><td class="mono">{{ row.cfop }}</td><td class="num">{{ row.items }}</td><td class="num">{{ m(row.icmsCents) }}</td><td class="num">{{ m(row.totalCents) }}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>
<style scoped>
.report { display: grid; gap: 18px; align-content: start; padding: 24px 28px 40px; max-width: 1180px; }
h1 { font-size: 22px; letter-spacing: -0.01em; }
.meta { color: var(--muted); font-size: 13.5px; }
.big { font-size: 34px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; }
.taxes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 28px; margin: 0; padding: 4px 18px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.taxes div { display: flex; justify-content: space-between; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--line-soft); }
.taxes div:nth-last-child(-n + 3) { border-bottom: 0; }
.taxes dt { color: var(--muted); }
.taxes dd { margin: 0; font-weight: 600; }
.grid { display: grid; gap: 16px; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); overflow-x: auto; }
.card h2 { font-size: 15px; padding: 14px 14px 10px; }
.state { display: grid; gap: 10px; justify-items: start; padding: 36px 28px; background: var(--surface); border: 1px dashed #a69ea1; border-radius: var(--r); }
.state p { color: var(--muted); }
@media (max-width: 760px) {
  .report { padding: 16px 14px 32px; }
  .taxes { grid-template-columns: 1fr 1fr; gap: 0 18px; }
  .taxes div:nth-last-child(-n + 3) { border-bottom: 1px solid var(--line-soft); }
  .taxes div:nth-last-child(-n + 2) { border-bottom: 0; }
  .big { font-size: 28px; }
}
</style>
