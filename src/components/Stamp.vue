<script setup lang="ts">
import type { NoteStatus } from "../../shared/core";
defineProps<{ status: NoteStatus; label: string; protocol?: string }>();
</script>
<template>
  <span class="stamp" :class="status">
    {{ label }}
    <small v-if="protocol">{{ protocol }}</small>
  </span>
</template>
<style scoped>
.stamp {
  display: inline-flex; align-items: center; gap: 6px; padding: 0;
  font-weight: 500; font-size: 12px; white-space: nowrap; line-height: 1.5;
}
.stamp::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
.stamp small { color: #5F6B7A; font-weight: 400; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; }
.autorizada { color: #067647; }
.cancelada { color: #B42318; }
.denegada { color: #5F6B7A; }
.aguardando { color: #B54708; }
</style>
