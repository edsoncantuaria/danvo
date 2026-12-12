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
      <span aria-hidden="true">▾</span>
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
.picker-label { font-size: 12px; font-weight: 600; color: #554A63; }
.picker-btn {
  min-height: 38px; padding: 0 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;
  background: #F8F7FA; border: 1px solid #CFC8DA; border-radius: 7px; color: #17121D;
  font: inherit; font-size: 14px; cursor: pointer; text-align: left;
}
.picker-btn:focus-visible { outline: 2px solid #FF7A9E; outline-offset: 1px; }
.picker-list {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 50; margin: 0; padding: 4px;
  list-style: none; background: #F8F7FA; border: 1px solid #CFC8DA; border-radius: 8px;
  box-shadow: 0 10px 28px rgb(23 18 29 / .18); max-height: 260px; overflow: auto;
}
.picker-list button {
  width: 100%; min-height: 38px; padding: 6px 10px; border: 0; border-radius: 6px; background: none;
  font: inherit; font-size: 14px; color: #17121D; text-align: left; cursor: pointer;
}
.picker-list button:hover, .picker-list button.active { background: #EDE6F5; }
</style>
