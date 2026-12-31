<script setup lang="ts">
import IconCircleAlert from "~icons/mingcute/warning-line";
import IconCircleCheck from "~icons/mingcute/check-circle-line";
import IconX from "~icons/mingcute/close-line";
import { t } from "../i18n";
import { dismissToast, toasts } from "../store";
</script>
<template>
  <div class="toasts" role="region" aria-live="polite" :aria-label="t.notices">
    <TransitionGroup name="toast">
      <div v-for="item in toasts" :key="item.id" class="toast" :class="item.kind" :role="item.kind === 'err' ? 'alert' : 'status'">
        <IconCircleAlert v-if="item.kind === 'err'" width="18" height="18" />
        <IconCircleCheck v-else width="18" height="18" />
        <span class="text">{{ item.text }}</span>
        <button v-if="item.actionLabel" type="button" class="act" @click="item.action?.(); dismissToast(item.id)">{{ item.actionLabel }}</button>
        <button type="button" class="x tip" :data-tip="t.dismiss" :aria-label="t.dismiss" @click="dismissToast(item.id)"><IconX width="16" height="16" /></button>
      </div>
    </TransitionGroup>
  </div>
</template>
<style scoped>
.toasts { position: fixed; z-index: 110; right: 20px; bottom: 20px; display: grid; gap: 8px; width: min(420px, calc(100vw - 32px)); }
.toast {
  display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 10px;
  padding: 10px 8px 10px 14px; background: var(--ink); color: #fff; border-radius: var(--r);
  box-shadow: 0 8px 24px rgb(20 33 38 / 0.28); font-size: 14px;
}
.toast.err { background: #5c1a18; }
.toast svg { color: var(--accent-line); }
.text { line-height: 1.35; overflow-wrap: anywhere; }
.act {
  min-height: 32px; padding: 0 12px; border: 1px solid rgb(255 255 255 / 0.4); border-radius: var(--r-sm);
  background: transparent; color: #fff; font-weight: 600; font-size: 13px; white-space: nowrap;
}
.act:hover { background: rgb(255 255 255 / 0.14); }
.x { width: 32px; height: 32px; display: grid; place-items: center; border: 0; background: none; color: #fff; border-radius: var(--r-sm); }
.x:hover { background: rgb(255 255 255 / 0.14); }
.toast-enter-active, .toast-leave-active { transition: opacity var(--t-mid) var(--ease), transform var(--t-mid) var(--ease); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(12px); }
@media (max-width: 760px) { .toasts { bottom: 16px; right: 16px; } }
</style>
