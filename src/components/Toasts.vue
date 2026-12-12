<script setup lang="ts">
defineProps<{ items: { id: number; text: string; kind: "ok" | "err" }[] }>();
</script>
<template>
  <div class="toasts" aria-live="polite">
    <p v-for="t in items" :key="t.id" :class="t.kind">{{ t.text }}</p>
  </div>
</template>
<style scoped>
.toasts { position: fixed; right: 16px; bottom: 84px; z-index: 95; display: grid; gap: 8px; max-width: min(380px, calc(100vw - 32px)); }
.toasts p { margin: 0; padding: 12px 16px; border-radius: 8px; font-size: 14px; line-height: 1.45; box-shadow: 0 10px 28px rgb(23 18 29 / .25); }
.ok { background: #3D1454; color: #F8F7FA; border-left: 5px solid #FF7A9E; }
.err { background: #A4133C; color: #fff; }
</style>
