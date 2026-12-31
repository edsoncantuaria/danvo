<script setup lang="ts">
import { computed, ref, watch } from "vue";
import IconBuilding2 from "~icons/mingcute/building-2-line";
import IconImagePlus from "~icons/mingcute/pic-line";
import IconTrash2 from "~icons/mingcute/delete-2-line";
import { isValidCnpj, maskCnpj } from "../../shared/core";
import { t } from "../i18n";
import { company, emitters, filterEmitter, logoUrlOf, saveCompany } from "../store";
import { formatDoc } from "../../shared/core";

const name = ref(company.value?.name ?? "");
const cnpj = ref(company.value?.cnpj ? maskCnpj(company.value.cnpj) : "");
const logoFile = ref<File | null>(null);
const logoPreview = ref<string | null>(null);
const removeLogo = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const nameError = ref("");
const cnpjError = ref("");
watch(company, (c) => { if (c) { name.value = c.name; cnpj.value = maskCnpj(c.cnpj); } });

const shownLogo = computed(() => logoPreview.value ?? (removeLogo.value ? null : logoUrlOf(company.value)));
function onLogo(e: Event) {
  const el = e.target as HTMLInputElement;
  const file = el.files?.[0] ?? null;
  el.value = "";
  if (!file) return;
  logoFile.value = file; removeLogo.value = false;
  if (logoPreview.value) URL.revokeObjectURL(logoPreview.value);
  logoPreview.value = URL.createObjectURL(file);
}
function dropLogo() {
  logoFile.value = null; logoPreview.value = null; removeLogo.value = true;
}
async function submit() {
  nameError.value = name.value.trim().length < 2 ? t.value.nameShort : "";
  cnpjError.value = cnpj.value && !isValidCnpj(cnpj.value) ? t.value.cnpjInvalid : "";
  if (nameError.value || cnpjError.value) return;
  const form = new FormData();
  form.set("name", name.value.trim());
  form.set("cnpj", cnpj.value);
  if (logoFile.value) form.set("logo", logoFile.value);
  if (removeLogo.value) form.set("removeLogo", "1");
  await saveCompany(form);
  logoFile.value = null; removeLogo.value = false;
}
</script>
<template>
  <section class="company">
    <h1>{{ t.companyTitle }}</h1>
    <form class="form" novalidate @submit.prevent="submit">
      <div class="logo-row">
        <div class="logo-box" :class="{ empty: !shownLogo }">
          <img v-if="shownLogo" :src="shownLogo" alt="" class="preview">
          <IconBuilding2 v-else width="30" height="30" />
        </div>
        <div class="logo-side">
          <span class="lbl">{{ t.companyLogo }}</span>
          <p class="field-hint">{{ t.logoHint }}</p>
          <div class="logo-actions">
            <button type="button" class="btn btn-quiet" @click="fileInput?.click()"><IconImagePlus width="16" height="16" />{{ shownLogo ? t.logoReplace : t.logoPick }}</button>
            <button v-if="shownLogo" type="button" class="btn btn-ghost" @click="dropLogo"><IconTrash2 width="16" height="16" />{{ t.logoRemove }}</button>
          </div>
          <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" tabindex="-1" :aria-label="t.companyLogo" @change="onLogo">
        </div>
      </div>
      <div class="field">
        <label for="c-name">{{ t.companyName }}</label>
        <input id="c-name" v-model="name" class="input" autocomplete="organization" :aria-invalid="Boolean(nameError)" :aria-describedby="nameError ? 'e-name' : undefined">
        <span v-if="nameError" id="e-name" class="field-error" role="alert">{{ nameError }}</span>
      </div>
      <div class="field">
        <label for="c-cnpj">{{ t.companyCnpj }}</label>
        <input id="c-cnpj" v-model="cnpj" class="input mono" inputmode="numeric" placeholder="00.000.000/0000-00" :aria-invalid="Boolean(cnpjError)" :aria-describedby="cnpjError ? 'e-cnpj' : undefined" @input="cnpj = maskCnpj(cnpj)">
        <span v-if="cnpjError" id="e-cnpj" class="field-error" role="alert">{{ cnpjError }}</span>
      </div>
      <button type="submit" class="btn btn-primary save">{{ company ? t.companySave : t.companyCreate }}</button>
    </form>

    <div v-if="company" class="emitters">
      <h2>{{ t.emittersTitle }}</h2>
      <p class="field-hint">{{ t.emittersHint }}</p>
      <p v-if="!emitters.length" class="empty">{{ t.emittersEmpty }}</p>
      <table v-else class="tbl stack">
        <tbody>
          <tr v-for="e in emitters" :key="e.doc">
            <td class="lead">{{ e.name }}<small class="mono">{{ formatDoc(e.doc) }}</small></td>
            <td class="num" :data-label="t.count">{{ e.count }}</td>
            <td class="lead"><button type="button" class="btn-link" @click="filterEmitter(e.doc)">{{ t.filterByEmitter }}</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
<style scoped>
.company { display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; gap: 22px; align-content: start; padding: 24px 28px 40px; max-width: 760px; }
h2 { font-size: 20px; }
.form { display: grid; gap: 16px; padding: 22px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.logo-row { display: flex; gap: 18px; align-items: center; }
.logo-box { width: 96px; height: 96px; flex: none; display: grid; place-items: center; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface-2); overflow: hidden; }
.logo-box.empty { border-style: dashed; color: #7b888c; }
.preview { width: 100%; height: 100%; object-fit: contain; }
.logo-side { display: grid; gap: 6px; }
.lbl { font-size: 13px; font-weight: 500; }
.logo-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.save { justify-self: start; }
.emitters { display: grid; gap: 8px; padding: 18px 22px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
.empty { color: var(--muted); }
small { display: block; color: var(--muted); font-size: 12px; }
@media (max-width: 760px) { .company { padding: 16px 14px 32px; } .form { padding: 16px; } .logo-row { align-items: flex-start; } }
</style>
