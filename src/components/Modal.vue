<script setup lang="ts">
defineProps<{ title: string; body: string; cancelLabel: string; confirmLabel: string }>();
const emit = defineEmits<{ cancel: []; confirm: [] }>();
</script>
<template>
  <div class="overlay" @click.self="emit('cancel')">
    <div class="modal" role="alertdialog" aria-modal="true" :aria-label="title">
      <h3>{{ title }}</h3>
      <p>{{ body }}</p>
      <div class="row">
        <button type="button" class="btn ghost" @click="emit('cancel')">{{ cancelLabel }}</button>
        <button type="button" class="btn danger" @click="emit('confirm')">{{ confirmLabel }}</button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.overlay { position: fixed; inset: 0; background: rgb(23 18 29 / .55); display: grid; place-items: center; z-index: 90; padding: 16px; }
.modal { background: #F8F7FA; color: #17121D; border-radius: 12px; padding: 24px; max-width: 420px; width: 100%; border-top: 6px solid #A4133C; }
.modal h3 { margin: 0 0 8px; font-size: 19px; }
.modal p { margin: 0 0 20px; color: #554A63; line-height: 1.5; }
.row { display: flex; gap: 10px; justify-content: flex-end; }
.btn { min-height: 42px; padding: 0 18px; border-radius: 7px; font: inherit; font-weight: 600; cursor: pointer; }
.ghost { background: none; border: 1px solid #CFC8DA; color: #17121D; }
.danger { background: #A4133C; border: 1px solid #A4133C; color: #fff; }
</style>
