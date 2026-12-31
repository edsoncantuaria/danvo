<script setup lang="ts">
import IconScanBarcode from "~icons/mingcute/barcode-scan-line";
withDefaults(defineProps<{ size?: number; inverse?: boolean }>(), { size: 32, inverse: false });
</script>
<template>
  <span class="logo" :class="{ inverse }" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <IconScanBarcode :width="Math.round(size * 0.62)" :height="Math.round(size * 0.62)" />
  </span>
</template>
<style scoped>
.logo { display: inline-grid; place-items: center; flex: none; border-radius: 6px; background: var(--accent); color: #fff; }
.logo.inverse { background: #fff; color: var(--ink); }
</style>
