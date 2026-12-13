<script setup lang="ts">
import { ref } from "vue";
defineProps<{ text: string; label: string }>();
const open = ref(false);
</script>
<template>
  <span class="tip">
    <button type="button" class="tip-btn" :aria-label="label" :aria-expanded="open" @click="open = !open">ⓘ</button>
    <span v-if="open" class="tip-pop" role="note">{{ text }}</span>
  </span>
</template>
<style scoped>
.tip { position: relative; display: inline-flex; }
.tip-btn { border: 0; background: none; color: #4C2A73; font-size: 15px; cursor: pointer; padding: 2px 4px; min-width: 28px; min-height: 28px; }
.tip-pop {
  position: absolute; left: 0; top: calc(100% + 6px); z-index: 40; width: 260px;
  background: #171A21; color: #FFFFFF; padding: 10px 12px; border-radius: 6px;
  font-size: 13px; line-height: 1.45; box-shadow: 0 6px 18px rgb(23 26 33 / .18);
}
</style>
