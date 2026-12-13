<script setup lang="ts">
import type { Dict } from "../i18n";
defineProps<{ t: Dict }>();
const emit = defineEmits<{ pick: [format: string, kind: string]; close: [] }>();
</script>
<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="t.exportMenu">
      <h3>{{ t.exportMenu }}</h3>
      <div class="options">
        <button type="button" class="option" @click="emit('pick', 'csv', 'notes')">{{ t.exportCsv }}</button>
        <button type="button" class="option" @click="emit('pick', 'json', 'notes')">{{ t.exportJson }}</button>
        <button type="button" class="option" @click="emit('pick', 'csv', 'items')">{{ t.exportItemsCsv }}</button>
        <button type="button" class="option" @click="emit('pick', 'json', 'items')">{{ t.exportItemsJson }}</button>
      </div>
      <div class="row">
        <button type="button" class="btn ghost" @click="emit('close')">{{ t.cancel }}</button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.overlay { position: fixed; inset: 0; background: rgb(23 18 29 / .55); display: grid; place-items: center; z-index: 90; padding: 16px; }
.modal { background: #FFFFFF; color: #1A1D21; border-radius: 6px; padding: 22px; max-width: 420px; width: 100%; border: 1px solid #E3E6EA; }
.modal h3 { margin: 0 0 14px; font-size: 15px; font-weight: 600; }
.options { display: grid; gap: 6px; margin-bottom: 20px; }
.option {
  min-height: 40px; display: flex; align-items: center; padding: 0 12px; border: 1px solid #D0D5DD;
  border-radius: 6px; background: #FFFFFF; color: #1A1D21; font: inherit; font-size: 13px; font-weight: 500; text-align: left;
}
.option:hover { background: #F2F4F7; }
.row { display: flex; gap: 10px; justify-content: flex-end; }
.btn { min-height: 32px; padding: 0 14px; border-radius: 5px; font-size: 13px; font: inherit; font-weight: 600; }
.ghost { background: #FFFFFF; border: 1px solid #D0D5DD; color: #1A1D21; font-weight: 500; }
</style>
