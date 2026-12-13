<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import JsBarcode from "jsbarcode";
const props = defineProps<{ value: string; height?: number }>();
const el = ref<SVGSVGElement | null>(null);
function draw() {
  if (!el.value) return;
  JsBarcode(el.value, props.value, {
    format: "CODE128", displayValue: false, height: props.height ?? 44,
    width: 1.6, margin: 0, background: "transparent", lineColor: "#171A21",
  });
}
onMounted(draw);
watch(() => props.value, draw);
</script>
<template>
  <svg ref="el" class="barcode" role="img" :aria-label="value" />
</template>
<style scoped>
.barcode { width: 100%; max-width: 420px; height: auto; display: block; }
</style>
