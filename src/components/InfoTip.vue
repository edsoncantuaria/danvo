<script setup lang="ts">
import { ref } from "vue";
defineProps<{ text: string; label: string }>();
const open = ref(false);
</script>
<template>
  <span class="tip">
    <button type="button" class="tip-btn" :aria-label="label" :aria-expanded="open" @click="open = !open"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></button>
    <span v-if="open" class="tip-pop" role="note">{{ text }}</span>
  </span>
</template>
<style scoped>
.tip { position: relative; display: inline-flex; }
.tip-btn { border: 0; background: none; color: #5F6B7A; cursor: pointer; padding: 2px; min-width: 24px; min-height: 24px; display: inline-grid; place-items: center; border-radius: 5px; vertical-align: middle; }
.tip-pop {
  position: absolute; left: 0; top: calc(100% + 6px); z-index: 40; width: 260px;
  background: #FFFFFF; color: #1A1D21; border: 1px solid #E3E6EA; padding: 12px; border-radius: 6px;
  font-size: 13px; line-height: 1.5; box-shadow: 0 4px 12px rgb(26 29 33 / .10);
}
</style>
