<script setup lang="ts">
import { computed, ref } from "vue";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-vue-next";
import { t, tag } from "../i18n";

const props = defineProps<{ label: string; modelValue: string }>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);
const cursor = ref(props.modelValue ? new Date(`${props.modelValue}T12:00:00`) : new Date());
const monthLabel = computed(() => cursor.value.toLocaleDateString(tag.value, { month: "long", year: "numeric" }));
const weekdays = computed(() => Array.from({ length: 7 }, (_, i) =>
  new Date(2023, 0, 1 + i).toLocaleDateString(tag.value, { weekday: "narrow" })));
const days = computed(() => {
  const y = cursor.value.getFullYear(); const m = cursor.value.getMonth();
  const first = new Date(y, m, 1).getDay();
  const total = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= total; d += 1) cells.push(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return cells;
});
const shown = computed(() => props.modelValue
  ? new Date(`${props.modelValue}T12:00:00`).toLocaleDateString(tag.value) : t.value.noDate);
const move = (n: number) => { cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1); };
function pick(day: string) { emit("update:modelValue", day); open.value = false; }
function onFocusOut(e: FocusEvent) { if (!root.value?.contains(e.relatedTarget as Node | null)) open.value = false; }
</script>
<template>
  <div ref="root" class="cal" @focusout="onFocusOut" @keydown.esc.stop="open = false">
    <span class="lbl">{{ label }}</span>
    <button type="button" class="trigger" :aria-expanded="open" aria-haspopup="dialog" @click="open = !open">
      <span :class="{ empty: !modelValue }">{{ shown }}</span>
      <CalendarDays :size="16" :stroke-width="1.8" />
    </button>
    <div v-if="open" class="pop box" role="dialog" :aria-label="label">
      <div class="head">
        <button type="button" class="btn btn-ghost btn-icon nav" :aria-label="t.previousMonth" @click="move(-1)"><ChevronLeft :size="18" :stroke-width="1.8" /></button>
        <strong>{{ monthLabel }}</strong>
        <button type="button" class="btn btn-ghost btn-icon nav" :aria-label="t.nextMonth" @click="move(1)"><ChevronRight :size="18" :stroke-width="1.8" /></button>
      </div>
      <div class="grid">
        <span v-for="(w, i) in weekdays" :key="`w${i}`" class="wd" aria-hidden="true">{{ w }}</span>
        <template v-for="(day, i) in days" :key="i">
          <span v-if="!day" />
          <button v-else type="button" :class="{ active: day === modelValue }" :aria-pressed="day === modelValue" @click="pick(day)">{{ Number(day.slice(8)) }}</button>
        </template>
      </div>
      <button v-if="modelValue" type="button" class="btn btn-quiet clear" @click="emit('update:modelValue', ''); open = false"><X :size="15" :stroke-width="1.8" />{{ t.clearDate }}</button>
    </div>
  </div>
</template>
<style scoped>
.cal { position: relative; display: grid; gap: 6px; }
.lbl { font-size: 13px; font-weight: 500; }
.trigger {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 40px; padding: 0 12px;
  background: var(--surface); border: 1px solid #bdb9b5; border-radius: var(--r); font-weight: 500;
}
.trigger:hover { border-color: #9c9699; }
.trigger:focus-visible, .trigger[aria-expanded="true"] { outline: none; border-color: var(--wine); box-shadow: 0 0 0 3px rgb(94 27 49 / 0.2); }
.empty { color: #8a8184; font-weight: 400; }
.box { top: calc(100% + 4px); left: 0; width: 288px; padding: 12px; }
.head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; text-transform: capitalize; }
.nav { min-height: 36px; width: 36px; }
.grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
.wd { text-align: center; font-size: 12px; color: var(--muted); padding: 4px 0; text-transform: uppercase; }
.grid button { min-height: 36px; border: 0; border-radius: var(--r-sm); background: none; font-weight: 500; }
.grid button:hover { background: var(--surface-2); }
.grid button.active { background: var(--wine); color: #fff; font-weight: 600; }
.clear { width: 100%; margin-top: 8px; min-height: 36px; }
</style>
