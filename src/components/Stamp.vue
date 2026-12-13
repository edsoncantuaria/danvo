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
  display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px;
  border: 1px solid; border-radius: 4px; font-weight: 600;
  font-size: 11px; letter-spacing: .04em; text-transform: uppercase;
  white-space: nowrap; line-height: 1.5;
}
.stamp small { font-weight: 500; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; }
.autorizada { color: #166534; background: #EAF4EC; border-color: #BFDCC6; }
.cancelada { color: #9F1239; background: #FBEEF1; border-color: #EFC3CE; }
.denegada { color: #3F4754; background: #EEF0F3; border-color: #D3D8E0; }
.aguardando { color: #92400E; background: #FBF3E2; border-color: #E8D3A8; }
</style>
