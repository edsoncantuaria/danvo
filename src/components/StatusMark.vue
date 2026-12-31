<script setup lang="ts">
import IconBan from "~icons/mingcute/forbid-circle-line";
import IconCircleCheck from "~icons/mingcute/check-circle-line";
import IconClock from "~icons/mingcute/time-line";
import IconTriangleAlert from "~icons/mingcute/alert-line";
import type { NoteStatus } from "../../shared/core";
import { statusLabel } from "../store";
defineProps<{ status: NoteStatus | string }>();
</script>
<template>
  <span class="status" :class="`status-${status}`">
    <IconCircleCheck v-if="status === 'autorizada'" width="15" height="15" />
    <IconBan v-else-if="status === 'cancelada'" width="15" height="15" />
    <IconTriangleAlert v-else-if="status === 'denegada'" width="15" height="15" />
    <IconClock v-else width="15" height="15" />
    {{ statusLabel(status) }}
  </span>
</template>
