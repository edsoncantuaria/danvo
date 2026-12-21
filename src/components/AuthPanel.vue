<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowLeft, Eye, EyeOff } from "lucide-vue-next";
import { splitChave } from "../../shared/core";
import { locale, setLocale, t } from "../i18n";
import type { Locale } from "../i18n";
import { authError, authMode, authNotice, submitAuth, view } from "../store";
import type { AuthMode } from "../store";
import Combobox from "./Combobox.vue";
import Logo from "./Logo.vue";

const name = ref("");
const email = ref("");
const password = ref("");
const showPass = ref(false);
const sample = splitChave("35261211222333000181550010000010421381204576");
const localeOptions = [
  { value: "pt", label: "Português (Brasil)", flag: "/flags/br.svg", code: "PT" },
  { value: "en", label: "English (US)", flag: "/flags/us.svg", code: "EN" },
  { value: "es", label: "Español (España)", flag: "/flags/es.svg", code: "ES" },
];
const title = computed(() => ({ register: t.value.registerTitle, login: t.value.loginTitle, forgot: t.value.forgotTitle, reset: t.value.resetTitle })[authMode.value]);
const submitLabel = computed(() => ({ register: t.value.submitRegister, login: t.value.submitLogin, forgot: t.value.submitForgot, reset: t.value.submitReset })[authMode.value]);
function go(mode: AuthMode) { authMode.value = mode; authError.value = ""; authNotice.value = ""; }
</script>
<template>
  <main class="auth">
    <aside class="side dark">
      <button type="button" class="brand" @click="view = 'landing'"><Logo :size="32" inverse />Danvo</button>
      <div class="msg">
        <h2>{{ t.authSideTitle }}</h2>
        <p>{{ t.authSideBody }}</p>
        <p class="key mono" aria-hidden="true">
          <span v-for="s in sample" :key="s.field" :class="{ dv: s.field === 'dv' }">{{ s.digits }}</span>
        </p>
      </div>
    </aside>
    <section class="panel">
      <div class="top">
        <button type="button" class="btn btn-ghost back" @click="view = 'landing'"><ArrowLeft :size="16" :stroke-width="1.8" />Danvo</button>
        <Combobox :model-value="locale" :options="localeOptions" :label="t.language" compact align="right" @update:model-value="(v) => setLocale(v as Locale)" />
      </div>
      <form class="form" novalidate @submit.prevent="submitAuth({ name, email, password })">
        <h1>{{ title }}</h1>
        <label v-if="authMode === 'register'" class="field"><span>{{ t.fieldName }}</span>
          <input v-model="name" class="input" type="text" autocomplete="name" required></label>
        <label v-if="authMode !== 'reset'" class="field"><span>{{ t.fieldEmail }}</span>
          <input v-model="email" class="input" type="email" autocomplete="email" required></label>
        <div v-if="authMode !== 'forgot'" class="field">
          <label for="pw">{{ authMode === 'reset' ? t.fieldNewPassword : t.fieldPassword }}</label>
          <span class="pass">
            <input id="pw" v-model="password" class="input" :type="showPass ? 'text' : 'password'" :autocomplete="authMode === 'login' ? 'current-password' : 'new-password'" required minlength="8">
            <button type="button" class="eye tip" :data-tip="showPass ? t.hidePassword : t.showPassword" :aria-label="showPass ? t.hidePassword : t.showPassword" :aria-pressed="showPass" @click="showPass = !showPass">
              <EyeOff v-if="showPass" :size="18" :stroke-width="1.8" /><Eye v-else :size="18" :stroke-width="1.8" />
            </button>
          </span>
          <span v-if="authMode !== 'login'" class="field-hint">{{ t.passwordHint }}</span>
        </div>
        <p v-if="authError" class="field-error" role="alert">{{ authError }}</p>
        <p v-if="authNotice" class="notice" role="status">{{ authNotice }}</p>
        <button type="submit" class="btn btn-primary">{{ submitLabel }}</button>
        <div class="links">
          <button v-if="authMode === 'login'" type="button" class="btn-link" @click="go('register')">{{ t.linkRegister }}</button>
          <button v-if="authMode === 'login'" type="button" class="btn-link" @click="go('forgot')">{{ t.linkForgot }}</button>
          <button v-if="authMode !== 'login'" type="button" class="btn-link" @click="go('login')">{{ t.linkLogin }}</button>
        </div>
      </form>
    </section>
  </main>
</template>
<style scoped>
.auth { display: grid; grid-template-columns: minmax(340px, 5fr) 7fr; min-height: 100dvh; }
.side { display: flex; flex-direction: column; justify-content: space-between; gap: 40px; padding: 32px 40px; background: var(--wine-deep); color: #fff; }
.brand { display: inline-flex; align-items: center; gap: 10px; border: 0; background: none; color: #fff; font-weight: 600; font-size: 18px; padding: 0; }
.msg { display: grid; gap: 14px; max-width: 420px; }
h2 { font-size: 26px; line-height: 1.2; letter-spacing: -0.01em; }
.msg p { color: #e3cdd4; }
.key { display: flex; flex-wrap: wrap; gap: 2px 8px; margin-top: 12px; font-size: 14px; color: #b79aa4; }
.key .dv { color: #fff; box-shadow: inset 0 -2px 0 var(--wine-on-dark); }
.panel { display: flex; flex-direction: column; padding: 24px 40px 48px; background: var(--bg); }
.top { display: flex; justify-content: space-between; align-items: center; }
.back { display: none; font-weight: 600; }
.form { display: grid; gap: 16px; width: 100%; max-width: 400px; margin: auto; padding-top: 24px; }
h1 { font-size: 26px; letter-spacing: -0.01em; }
.pass { position: relative; display: block; }
.pass .input { padding-right: 44px; }
.eye { position: absolute; right: 2px; top: 2px; width: 36px; height: 36px; display: grid; place-items: center; border: 0; background: none; color: var(--muted); border-radius: var(--r-sm); }
.eye:hover { color: var(--ink); background: var(--surface-2); }
.notice { color: var(--ok); font-weight: 500; }
.links { display: flex; gap: 18px; flex-wrap: wrap; }
@media (max-width: 860px) {
  .auth { grid-template-columns: 1fr; }
  .side { display: none; }
  .back { display: inline-flex; }
  .panel { padding: 16px 20px 40px; }
}
</style>
