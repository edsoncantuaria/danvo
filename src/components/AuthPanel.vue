<script setup lang="ts">
import { ref } from "vue";
import type { Dict } from "../i18n";

defineProps<{ t: Dict; mode: "login" | "register" | "forgot" | "reset"; error: string; notice: string }>();
const emit = defineEmits<{
  submit: [{ name: string; email: string; password: string }];
  mode: ["login" | "register" | "forgot"];
}>();
const name = ref("");
const email = ref("");
const password = ref("");
</script>

<template>
  <main class="auth-wrap">
    <form class="auth" @submit.prevent="emit('submit', { name, email, password })">
      <p class="brand">Kevlo</p>
      <h1 v-if="mode === 'register'">{{ t.register }}</h1>
      <h1 v-else-if="mode === 'forgot'">{{ t.forgot }}</h1>
      <h1 v-else-if="mode === 'reset'">{{ t.resetTitle }}</h1>
      <h1 v-else>{{ t.login }}</h1>

      <label v-if="mode === 'register'">
        {{ t.myName }}
        <input v-model="name" type="text" autocomplete="name" required>
      </label>
      <label v-if="mode !== 'reset'">
        {{ t.myEmail }}
        <input v-model="email" type="email" autocomplete="email" required>
      </label>
      <label v-if="mode !== 'forgot'">
        {{ mode === 'reset' ? t.newPassword : t.myPassword }}
        <input v-model="password" type="password" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" required minlength="8">
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>

      <button type="submit" class="submit">
        {{ mode === 'register' ? t.register : mode === 'forgot' ? t.sendReset : mode === 'reset' ? t.resetTitle : t.login }}
      </button>

      <nav>
        <button v-if="mode !== 'register'" type="button" @click="emit('mode', 'register')">{{ t.register }}</button>
        <button v-if="mode !== 'login'" type="button" @click="emit('mode', 'login')">{{ t.backToLogin }}</button>
        <button v-if="mode === 'login'" type="button" @click="emit('mode', 'forgot')">{{ t.forgot }}</button>
      </nav>
    </form>
  </main>
</template>

<style scoped>
.auth-wrap { min-height: calc(100dvh - 57px); display: grid; place-items: center; padding: 24px 16px 90px; background: #1E1429; }
.auth {
  width: min(430px, 100%); background: #FFFFFF; color: #171A21; border-radius: 8px;
  padding: 28px; position: relative; display: grid; gap: 16px;
  box-shadow: 0 8px 24px rgb(0 0 0 / .28);
}
.brand { margin: 0; color: #4C2A73; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 0; font-size: 20px; font-weight: 600; }
label { display: grid; gap: 6px; font-size: 13px; font-weight: 600; color: #3F4754; }
input {
  min-height: 42px; padding: 0 12px; border: 1px solid #D3D8E0; border-radius: 6px;
  font: inherit; font-size: 16px; color: #171A21; background: #fff;
}
input:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; border-color: #4C2A73; }
.error { margin: 0; padding: 11px 14px; background: #FBEEF1; color: #9F1239; border-left: 3px solid #9F1239; border-radius: 6px; font-size: 14px; line-height: 1.45; }
.notice { margin: 0; padding: 11px 14px; background: #EEF0F3; color: #171A21; border-left: 3px solid #4C2A73; border-radius: 6px; font-size: 14px; line-height: 1.45; }
.submit {
  min-height: 44px; border: 0; border-radius: 6px; background: #4C2A73; color: #fff;
  font: inherit; font-weight: 600; font-size: 14px; cursor: pointer;
}
.submit:hover { background: #3A1F5C; }
nav { display: flex; gap: 8px; flex-wrap: wrap; }
nav button {
  border: 0; background: none; color: #4C2A73; font: inherit; font-weight: 600; font-size: 14px;
  cursor: pointer; padding: 8px 6px; min-height: 40px; text-decoration: underline; text-underline-offset: 3px;
}
</style>
