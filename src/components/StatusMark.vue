<script setup lang="ts">
import { Ban, CircleCheck, Clock, TriangleAlert } from "lucide-vue-next";
import type { NoteStatus } from "../../shared/core";
import { statusLabel } from "../store";
defineProps<{ status: NoteStatus | string }>();
</script>
<template>
  <span class="status" :class="`status-${status}`">
    <CircleCheck v-if="status === 'autorizada'" :size="15" :stroke-width="1.9" />
    <Ban v-else-if="status === 'cancelada'" :size="15" :stroke-width="1.9" />
    <TriangleAlert v-else-if="status === 'denegada'" :size="15" :stroke-width="1.9" />
    <Clock v-else :size="15" :stroke-width="1.9" />
    {{ statusLabel(status) }}
  </span>
</template>
