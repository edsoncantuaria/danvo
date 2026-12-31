<script setup lang="ts">
import { computed, ref } from "vue";
import IconListFilter from "~icons/mingcute/filter-line";
import { t } from "../i18n";
import { clearFilters, emitters, filters, hasFilters } from "../store";
import CalendarField from "./CalendarField.vue";
import Combobox from "./Combobox.vue";

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const statusOptions = computed(() => [
  { value: "", label: t.value.allStatus }, { value: "autorizada", label: t.value.authorized },
  { value: "cancelada", label: t.value.cancelled }, { value: "denegada", label: t.value.denied },
  { value: "aguardando", label: t.value.waiting },
]);
const emitterOptions = computed(() => [
  { value: "", label: t.value.allEmitters }, ...emitters.value.map((e) => ({ value: e.doc, label: e.name })),
]);
const sortOptions = computed(() => [
  { value: "recent", label: t.value.sortRecent }, { value: "oldest", label: t.value.sortOldest },
  { value: "valueDesc", label: t.value.sortValueDesc }, { value: "valueAsc", label: t.value.sortValueAsc },
  { value: "number", label: t.value.sortNumber },
]);
function onFocusOut(e: FocusEvent) { if (!root.value?.contains(e.relatedTarget as Node | null)) open.value = false; }
</script>
<template>
  <div ref="root" class="fp" @focusout="onFocusOut" @keydown.esc="open = false">
    <button type="button" class="btn btn-quiet" :aria-expanded="open" aria-haspopup="dialog" @click="open = !open">
      <IconListFilter width="16" height="16" />{{ t.filters }}
    </button>
    <div v-if="open" class="pop box" role="dialog" :aria-label="t.filters">
      <Combobox v-model="filters.status" :options="statusOptions" :label="t.filterStatus" show-label />
      <Combobox v-model="filters.emit" :options="emitterOptions" :label="t.filterEmitter" show-label searchable :search-label="t.emitterSearch" />
      <div class="dates">
        <CalendarField v-model="filters.from" :label="t.filterFrom" />
        <CalendarField v-model="filters.to" :label="t.filterTo" />
      </div>
      <Combobox v-model="filters.sort" :options="sortOptions" :label="t.sortBy" show-label />
      <button v-if="hasFilters || filters.sort !== 'recent'" type="button" class="btn-link" @click="clearFilters">{{ t.clearFilters }}</button>
    </div>
  </div>
</template>
<style scoped>
.fp { position: relative; }
.box { top: calc(100% + 6px); right: 0; width: 340px; padding: 16px; display: grid; gap: 14px; }
.dates { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
@media (max-width: 760px) { .box { position: fixed; left: 12px; right: 12px; top: auto; bottom: 12px; width: auto; max-height: 70dvh; overflow-y: auto; } }
</style>
