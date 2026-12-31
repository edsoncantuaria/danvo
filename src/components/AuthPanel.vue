<script setup lang="ts">
import { computed, ref } from "vue";
import IconArrowLeft from "~icons/mingcute/arrow-left-line";
import IconEye from "~icons/mingcute/eye-line";
import IconEyeOff from "~icons/mingcute/eye-close-line";
import { locale, localeOptions, setLocale, t } from "../i18n";
import type { Locale } from "../i18n";
import { authError, authMode, authNotice, submitAuth, view } from "../store";
import type { AuthMode } from "../store";
import Combobox from "./Combobox.vue";
import Logo from "./Logo.vue";

const name = ref("");
const email = ref("");
const password = ref("");
const showPass = ref(false);
const title = computed(() => ({ register: t.value.registerTitle, login: t.value.loginTitle, forgot: t.value.forgotTitle, reset: t.value.resetTitle })[authMode.value]);
const submitLabel = computed(() => ({ register: t.value.submitRegister, login: t.value.submitLogin, forgot: t.value.submitForgot, reset: t.value.submitReset })[authMode.value]);
function go(mode: AuthMode) { authMode.value = mode; authError.value = ""; authNotice.value = ""; }
</script>
<template>
  <main class="auth">
    <div class="top">
      <button type="button" class="btn btn-ghost brand" @click="view = 'landing'"><IconArrowLeft width="16" height="16" /><Logo :size="28" /><span>Danvo</span></button>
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
            <IconEyeOff v-if="showPass" width="18" height="18" /><IconEye v-else width="18" height="18" />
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
  </main>
</template>
<style scoped>
.auth { display: flex; flex-direction: column; min-height: 100dvh; padding: 12px clamp(16px, 5vw, 72px) 40px; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.brand { padding: 0 6px; font-family: var(--font-title); font-weight: 600; font-size: 20px; }
.form { display: grid; gap: 16px; width: 100%; max-width: 420px; margin: auto; padding: 28px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
h1 { font-size: 30px; line-height: 1.15; }
.pass { position: relative; display: block; }
.pass .input { padding-right: 44px; }
.eye { position: absolute; right: 2px; top: 2px; width: 36px; height: 36px; display: grid; place-items: center; border: 0; background: none; color: var(--muted); border-radius: var(--r-sm); }
.eye:hover { color: var(--ink); background: var(--surface-2); }
.eye.tip::after { left: auto; right: 0; transform: translateY(4px); }
.eye.tip:hover::after, .eye.tip:focus-visible::after { transform: none; }
.notice { color: var(--ok); font-weight: 500; }
.links { display: flex; gap: 18px; flex-wrap: wrap; }
@media (max-width: 520px) { .form { padding: 20px 16px; margin-top: 32px; margin-bottom: auto; } .eye { width: 40px; height: 40px; top: 2px; } }
</style>
