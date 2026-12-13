<script setup lang="ts">
export interface ToastItem {
  id: number; text: string; kind: "ok" | "err";
  actionLabel?: string; action?: () => void;
}
defineProps<{ items: ToastItem[] }>();
const emit = defineEmits<{ dismiss: [number] }>();
</script>
<template>
  <div class="toasts" aria-live="polite">
    <p v-for="t in items" :key="t.id" :class="t.kind">
      <span>{{ t.text }}</span>
      <button v-if="t.actionLabel && t.action" type="button" class="toast-action"
        @click="t.action(); emit('dismiss', t.id)">{{ t.actionLabel }}</button>
    </p>
  </div>
</template>
<style scoped>
.toasts { position: fixed; right: 16px; bottom: 84px; z-index: 95; display: grid; gap: 8px; max-width: min(380px, calc(100vw - 32px)); }
.toasts p { margin: 0; padding: 10px 14px; background: #FFFFFF; color: #1A1D21; border: 1px solid #E3E6EA; border-radius: 6px; font-size: 13px; font-weight: 500; line-height: 1.45; box-shadow: 0 4px 12px rgb(26 29 33 / .10); display: flex; align-items: center; gap: 14px; justify-content: space-between; }
.ok { border-left: 2px solid #067647; }
.err { border-left: 2px solid #B42318; }
.toast-action { border: 0; background: none; padding: 4px 2px; min-height: 28px; font: inherit; font-size: 13px; font-weight: 600; color: #4C2A73; cursor: pointer; white-space: nowrap; text-decoration: underline; text-underline-offset: 3px; }
</style>
