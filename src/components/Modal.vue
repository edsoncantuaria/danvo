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
.modal { background: #FFFFFF; color: #1A1D21; border-radius: 6px; padding: 22px; max-width: 420px; width: 100%; border: 1px solid #E3E6EA; }
.modal h3 { margin: 0 0 8px; font-size: 15px; font-weight: 600; }
.modal p { margin: 0 0 20px; color: #5F6B7A; line-height: 1.5; }
.row { display: flex; gap: 10px; justify-content: flex-end; }
.btn { min-height: 32px; padding: 0 14px; border-radius: 5px; font-size: 13px; font: inherit; font-weight: 600; cursor: pointer; }
.ghost { background: #FFFFFF; border: 1px solid #D0D5DD; color: #1A1D21; font-weight: 500; }
.danger { background: #B42318; border: 1px solid #B42318; color: #fff; }
</style>
