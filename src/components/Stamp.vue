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
  display: inline-flex; align-items: center; gap: 6px;
  padding: 3px 10px; border: 2px solid currentColor; border-radius: 4px;
  font-weight: 700; font-size: 11.5px; letter-spacing: .06em; text-transform: uppercase;
  white-space: nowrap; line-height: 1.5; transform: rotate(-3deg);
}
.stamp::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
.stamp small { font-weight: 500; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; }
.autorizada { color: #5B2A86; }
.cancelada { color: #A4133C; }
.denegada { color: #4A4257; text-decoration: line-through; }
.aguardando { color: #8A5A00; }
</style>
