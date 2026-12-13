<script setup lang="ts">
import { ref } from "vue";
const props = defineProps<{ label: string; modelValue: string; options: { value: string; label: string }[] }>();
const emit = defineEmits<{ "update:modelValue": [string] }>();
const open = ref(false);
function choose(v: string) { emit("update:modelValue", v); open.value = false; }
</script>
<template>
  <div class="picker">
    <span class="picker-label">{{ label }}</span>
    <button type="button" class="picker-btn" :aria-expanded="open" @click="open = !open">
      {{ options.find((o) => o.value === props.modelValue)?.label ?? label }}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <ul v-if="open" class="picker-list" role="listbox" :aria-label="label">
      <li v-for="o in options" :key="o.value">
        <button type="button" role="option" :aria-selected="o.value === modelValue" :class="{ active: o.value === modelValue }" @click="choose(o.value)">{{ o.label }}</button>
      </li>
    </ul>
  </div>
</template>
<style scoped>
.picker { position: relative; display: grid; gap: 4px; }
.picker-label { font-size: 12px; font-weight: 500; color: #5F6B7A; }
.picker-btn {
  min-height: 32px; padding: 0 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;
  background: #FFFFFF; border: 1px solid #D0D5DD; border-radius: 5px; color: #1A1D21;
  font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; text-align: left;
}
.picker-btn:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; }
.picker-list {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 50; margin: 0; padding: 4px;
  list-style: none; background: #FFFFFF; border: 1px solid #D0D5DD; border-radius: 6px;
  box-shadow: 0 4px 12px rgb(26 29 33 / .10); max-height: 260px; overflow: auto;
}
.picker-list button {
  width: 100%; min-height: 32px; padding: 6px 10px; border: 0; border-radius: 4px; background: none;
  font: inherit; font-size: 13px; color: #1A1D21; text-align: left; cursor: pointer;
}
.picker-list button:hover, .picker-list button.active { background: #F2F4F7; }
</style>
