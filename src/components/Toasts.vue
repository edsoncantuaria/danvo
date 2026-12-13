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
.toasts p { margin: 0; padding: 11px 14px; border-radius: 6px; font-size: 13px; line-height: 1.45; box-shadow: 0 6px 18px rgb(23 26 33 / .18); }
.ok { background: #171A21; color: #FFFFFF; border-left: 3px solid #7A5CA8; }
.err { background: #9F1239; color: #fff; }
</style>
