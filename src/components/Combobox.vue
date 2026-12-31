<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import IconCheck from "~icons/mingcute/check-line";
import IconChevronDown from "~icons/mingcute/down-line";
import IconSearch from "~icons/mingcute/search-line";
import { t } from "../i18n";

export interface Option { value: string; label: string; flag?: string; code?: string }
const props = withDefaults(defineProps<{
  modelValue: string; options: Option[]; label: string; searchable?: boolean; searchLabel?: string;
  compact?: boolean; dark?: boolean; showLabel?: boolean; align?: "left" | "right"; up?: boolean;
}>(), { searchable: false, searchLabel: "", compact: false, dark: false, showLabel: false, align: "left", up: false });
const emit = defineEmits<{ "update:modelValue": [string] }>();

const open = ref(false);
const query = ref("");
const active = ref(0);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const search = ref<HTMLInputElement | null>(null);
const listId = `cb-${Math.random().toString(36).slice(2, 8)}`;

const current = computed(() => props.options.find((o) => o.value === props.modelValue) ?? props.options[0]);
const visible = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? props.options.filter((o) => o.label.toLowerCase().includes(q)) : props.options;
});

async function toggle() {
  open.value = !open.value;
  if (!open.value) return;
  query.value = "";
  active.value = Math.max(0, visible.value.findIndex((o) => o.value === props.modelValue));
  await nextTick();
  if (props.searchable) search.value?.focus();
  else root.value?.querySelector<HTMLElement>("[role=listbox]")?.focus();
}
function close(refocus = true) {
  open.value = false;
  if (refocus) trigger.value?.focus();
}
function pick(o: Option) { emit("update:modelValue", o.value); close(); }
function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  else if (e.key === "ArrowDown") { e.preventDefault(); active.value = Math.min(visible.value.length - 1, active.value + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); active.value = Math.max(0, active.value - 1); }
  else if (e.key === "Enter") { e.preventDefault(); const o = visible.value[active.value]; if (o) pick(o); }
  else if (e.key === "Tab") close(false);
}
function onFocusOut(e: FocusEvent) {
  if (!root.value?.contains(e.relatedTarget as Node | null)) open.value = false;
}
</script>
<template>
  <div ref="root" class="cb" :class="{ compact, dark, up }" @focusout="onFocusOut">
    <span v-if="showLabel" class="cb-label">{{ label }}</span>
    <button ref="trigger" type="button" class="cb-trigger" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="listId"
      :aria-label="showLabel ? undefined : label" @click="toggle" @keydown.down.prevent="!open && toggle()">
      <img v-if="current?.flag" :src="current.flag" alt="" class="flag">
      <span class="cb-value">{{ compact && current?.code ? current.code : current?.label }}</span>
      <IconChevronDown width="16" height="16" class="chev" :class="{ flip: open }" />
    </button>
    <div v-if="open" class="pop cb-pop" :class="align" @keydown="onKey">
      <label v-if="searchable" class="cb-search">
        <IconSearch width="15" height="15" />
        <input ref="search" v-model="query" type="text" :placeholder="searchLabel" :aria-label="searchLabel" @input="active = 0">
      </label>
      <ul :id="listId" role="listbox" tabindex="-1" :aria-label="label">
        <li v-for="(o, i) in visible" :key="o.value" role="option" :aria-selected="o.value === modelValue"
          :class="{ on: i === active, sel: o.value === modelValue }" @mousemove="active = i" @mousedown.prevent="pick(o)">
          <img v-if="o.flag" :src="o.flag" alt="" class="flag">
          <span class="lbl">{{ o.label }}</span>
          <IconCheck v-if="o.value === modelValue" width="16" height="16" />
        </li>
        <li v-if="!visible.length" class="none" role="presentation">{{ t.noResults }}</li>
      </ul>
    </div>
  </div>
</template>
<style scoped>
.cb { position: relative; display: grid; gap: 6px; min-width: 0; }
.cb-label { font-size: 13px; font-weight: 500; }
.cb-trigger {
  display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 0 10px 0 12px;
  background: var(--surface); border: 1px solid var(--line-field); border-radius: var(--r); font-weight: 500; text-align: left;
 
}
.cb-trigger:hover { border-color: #8b999d; }
.cb-trigger:focus-visible, .cb-trigger[aria-expanded="true"] { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px rgb(11 85 99 / 0.2); }
.cb-value { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chev { flex: none; color: var(--muted); transition: transform var(--t-fast) var(--ease); }
.chev.flip { transform: rotate(180deg); }
.flag { width: 20px; height: 15px; border-radius: 2px; object-fit: cover; flex: none; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.12); }
.compact .cb-trigger { min-height: 36px; width: auto; padding: 0 8px 0 10px; font-size: 13px; }
.dark .cb-trigger { background: transparent; border-color: rgb(255 255 255 / 0.35); color: #fff; }
.dark .cb-trigger:hover { background: rgb(255 255 255 / 0.1); }
.dark .chev { color: var(--accent-line); }
.dark .cb-trigger:focus-visible, .dark .cb-trigger[aria-expanded="true"] { border-color: var(--accent-line); box-shadow: 0 0 0 3px rgb(182 207 212 / 0.25); }
.cb-pop { top: calc(100% + 4px); min-width: 100%; width: max-content; max-width: 320px; }
.cb-pop.right { right: 0; }
.cb-pop.left { left: 0; }
.up .cb-pop { top: auto; bottom: calc(100% + 4px); }
.cb-search { display: flex; align-items: center; gap: 8px; margin: 2px 2px 4px; padding: 0 10px; min-height: 36px; border: 1px solid var(--line); border-radius: var(--r-sm); color: var(--muted); }
.cb-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); }
ul { list-style: none; margin: 0; padding: 0; max-height: 264px; overflow-y: auto; outline: none; }
li[role="option"] { display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 0 12px; border-radius: var(--r-sm); color: var(--ink); font-weight: 500; font-size: 14px; cursor: pointer; }
li.on { background: var(--surface-2); }
li.sel { color: var(--accent); font-weight: 600; }
.lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.none { padding: 10px 12px; color: var(--muted); font-size: 13px; }
</style>
