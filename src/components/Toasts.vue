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
.toasts p { margin: 0; padding: 10px 14px; background: #FFFFFF; color: #1A1D21; border: 1px solid #E3E6EA; border-radius: 6px; font-size: 13px; font-weight: 500; line-height: 1.45; box-shadow: 0 4px 12px rgb(26 29 33 / .10); }
.ok { border-left: 2px solid #067647; }
.err { border-left: 2px solid #B42318; }
</style>
