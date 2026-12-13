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
.modal { background: #FFFFFF; color: #171A21; border-radius: 8px; padding: 22px; max-width: 420px; width: 100%; border: 1px solid #E1E4EA; }
.modal h3 { margin: 0 0 8px; font-size: 16px; font-weight: 600; }
.modal p { margin: 0 0 20px; color: #5B6472; line-height: 1.5; }
.row { display: flex; gap: 10px; justify-content: flex-end; }
.btn { min-height: 40px; padding: 0 16px; border-radius: 6px; font-size: 14px; font: inherit; font-weight: 600; cursor: pointer; }
.ghost { background: none; border: 1px solid #D3D8E0; color: #171A21; }
.danger { background: #9F1239; border: 1px solid #9F1239; color: #fff; }
</style>
