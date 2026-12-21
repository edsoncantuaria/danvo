<script setup lang="ts">
import { ScanBarcode } from "lucide-vue-next";
withDefaults(defineProps<{ size?: number; inverse?: boolean }>(), { size: 32, inverse: false });
</script>
<template>
  <span class="logo" :class="{ inverse }" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <ScanBarcode :size="Math.round(size * 0.62)" :stroke-width="1.75" />
  </span>
</template>
<style scoped>
.logo { display: inline-grid; place-items: center; flex: none; border-radius: 6px; background: var(--wine); color: #fff; }
.logo.inverse { background: #fff; color: var(--wine-deep); }
</style>
