<script setup lang="ts">
import { CircleAlert, CircleCheck, X } from "lucide-vue-next";
import { t } from "../i18n";
import { dismissToast, toasts } from "../store";
</script>
<template>
  <div class="toasts" role="region" aria-live="polite" :aria-label="t.dismiss">
    <TransitionGroup name="toast">
      <div v-for="item in toasts" :key="item.id" class="toast" :class="item.kind" :role="item.kind === 'err' ? 'alert' : 'status'">
        <CircleAlert v-if="item.kind === 'err'" :size="18" :stroke-width="1.9" />
        <CircleCheck v-else :size="18" :stroke-width="1.9" />
        <span class="text">{{ item.text }}</span>
        <button v-if="item.actionLabel" type="button" class="act" @click="item.action?.(); dismissToast(item.id)">{{ item.actionLabel }}</button>
        <button type="button" class="x tip" :data-tip="t.dismiss" :aria-label="t.dismiss" @click="dismissToast(item.id)"><X :size="16" :stroke-width="1.9" /></button>
      </div>
    </TransitionGroup>
  </div>
</template>
<style scoped>
.toasts { position: fixed; z-index: 110; right: 20px; bottom: 20px; display: grid; gap: 8px; width: min(420px, calc(100vw - 32px)); }
.toast {
  display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 10px;
  padding: 10px 8px 10px 14px; background: var(--wine-deep); color: #fff; border-radius: var(--r);
  box-shadow: 0 8px 24px rgb(28 22 24 / 0.28); font-size: 14px;
}
.toast.err { background: #4a1210; }
.toast svg { color: var(--wine-on-dark); }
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
@media (max-width: 760px) { .toasts { bottom: 76px; right: 16px; } }
</style>
