<script setup lang="ts">
import { computed } from "vue";
import { t } from "../i18n";
import Modal from "./Modal.vue";

/** Dados de teste publicados pelos provedores; só aparece quando o servidor está em modo de teste. */
const props = defineProps<{ provider: string }>();
const emit = defineEmits<{ close: []; confirm: [] }>();
const rows = computed<[string, string][]>(() => (props.provider === "stripe"
  ? [[t.value.testCard, "4242 4242 4242 4242"], [t.value.testExpiry, t.value.testAnyDate], [t.value.testCvc, t.value.testAnyCvc]]
  : [[t.value.testCard, "Mastercard 5480 8328 0103 3311"], [t.value.testExpiry, "11/30"], [t.value.testCvc, "123"],
    [t.value.testName, "APRO"], [t.value.testDoc, "12345678909"]]));
</script>
<template>
  <Modal :title="t.testTitle" @close="emit('close')">
    <p class="intro">{{ t.testIntro }}</p>
    <dl>
      <div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd class="mono">{{ value }}</dd></div>
    </dl>
    <div class="actions">
      <button type="button" class="btn btn-quiet" @click="emit('close')">{{ t.cancel }}</button>
      <button type="button" class="btn btn-primary" data-autofocus @click="emit('confirm')">{{ t.testContinue }}</button>
    </div>
  </Modal>
</template>
<style scoped>
.intro { color: var(--muted); margin-bottom: 12px; }
dl { margin: 0 0 18px; }
dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; padding: 8px 0; border-bottom: 1px solid var(--line-soft); }
dt { color: var(--muted); }
dd { margin: 0; text-align: right; }
.actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; }
</style>
