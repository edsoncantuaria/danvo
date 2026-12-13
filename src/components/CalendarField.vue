<script setup lang="ts">
import { computed, ref } from "vue";
const props = defineProps<{ label: string; modelValue: string; localeTag: string }>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const open = ref(false);
const monthCursor = ref(props.modelValue ? new Date(`${props.modelValue}T12:00:00`) : new Date());
const monthLabel = computed(() => monthCursor.value.toLocaleDateString(props.localeTag, { month: "long", year: "numeric" }));
const days = computed(() => {
  const y = monthCursor.value.getFullYear(); const m = monthCursor.value.getMonth();
  const first = new Date(y, m, 1).getDay();
  const total = new Date(y, m + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= total; d += 1) cells.push(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return cells;
});
const shown = computed(() => props.modelValue
  ? new Date(`${props.modelValue}T12:00:00`).toLocaleDateString(props.localeTag)
  : "—");
function move(n: number) { monthCursor.value = new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth() + n, 1); }
function pick(day: string) { emit("update:modelValue", day); open.value = false; }
</script>
<template>
  <div class="cal">
    <span class="cal-label">{{ label }}</span>
    <button type="button" class="cal-btn" :aria-expanded="open" @click="open = !open">
      {{ shown }} <span aria-hidden="true">▦</span>
    </button>
    <div v-if="open" class="cal-pop">
      <div class="cal-head">
        <button type="button" aria-label="‹" @click="move(-1)">‹</button>
        <strong>{{ monthLabel }}</strong>
        <button type="button" aria-label="›" @click="move(1)">›</button>
      </div>
      <div class="cal-grid">
        <template v-for="(day, i) in days" :key="i">
          <span v-if="!day" />
          <button v-else type="button" :class="{ active: day === modelValue }" @click="pick(day)">{{ Number(day.slice(8)) }}</button>
        </template>
      </div>
      <button type="button" class="cal-clear" @click="emit('update:modelValue', ''); open = false">✕</button>
    </div>
  </div>
</template>
<style scoped>
.cal { position: relative; display: grid; gap: 4px; }
.cal-label { font-size: 12px; font-weight: 600; color: #5B6472; }
.cal-btn {
  min-height: 38px; padding: 0 12px; display: flex; justify-content: space-between; align-items: center;
  background: #FFFFFF; border: 1px solid #D3D8E0; border-radius: 7px; color: #171A21;
  font: inherit; font-size: 14px; cursor: pointer; font-variant-numeric: tabular-nums;
}
.cal-btn:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; }
.cal-pop {
  position: absolute; top: calc(100% + 4px); left: 0; z-index: 50; width: 264px; padding: 12px;
  background: #FFFFFF; border: 1px solid #D3D8E0; border-radius: 8px; box-shadow: 0 6px 18px rgb(23 26 33 / .14);
}
.cal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; text-transform: capitalize; }
.cal-head button, .cal-clear { border: 0; background: #EEF0F3; border-radius: 6px; min-width: 36px; min-height: 36px; cursor: pointer; font-size: 16px; color: #3A1F5C; }
.cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
.cal-grid button { min-height: 36px; border: 0; border-radius: 6px; background: none; cursor: pointer; font: inherit; font-size: 13px; color: #171A21; font-variant-numeric: tabular-nums; }
.cal-grid button:hover { background: #EEF0F3; }
.cal-grid button.active { background: #4C2A73; color: #fff; font-weight: 600; }
.cal-clear { margin-top: 8px; width: 100%; font-size: 13px; }
</style>
