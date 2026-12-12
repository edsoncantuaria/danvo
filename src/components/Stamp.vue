<script setup lang="ts">
import { computed } from "vue";
import type { NoteStatus } from "../../shared/core";
const props = defineProps<{ status: NoteStatus; label: string; protocol?: string }>();
const icon = computed(() => ({ autorizada: "✓", cancelada: "✕", denegada: "⊘", aguardando: "◷" })[props.status]);
</script>
<template>
  <span class="stamp" :class="status">
    <span aria-hidden="true">{{ icon }}</span> {{ label }}
    <small v-if="protocol">{{ protocol }}</small>
  </span>
</template>
<style scoped>
.stamp {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
  border: 2px solid currentColor; border-radius: 4px; font-weight: 700;
  font-size: 12px; letter-spacing: .06em; text-transform: uppercase;
  transform: rotate(-3deg); background: color-mix(in srgb, currentColor 6%, transparent);
  white-space: nowrap;
}
.stamp small { font-weight: 500; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; }
.autorizada { color: #5B2A86; }
.cancelada { color: #A4133C; }
.denegada { color: #3A3542; text-decoration: line-through; }
.aguardando { color: #8A5A00; border-style: dashed; }
@media (prefers-reduced-motion: no-preference) {
  .stamp { animation: settle .28s ease-out; }
  @keyframes settle { from { transform: rotate(-7deg) scale(1.14); opacity: 0; } to { transform: rotate(-3deg) scale(1); opacity: 1; } }
}
</style>
