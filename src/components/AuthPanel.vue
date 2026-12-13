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
.auth-wrap { min-height: calc(100dvh - 48px); display: grid; place-items: center; padding: 24px 16px 80px; background: #F7F8FA; }
.auth {
  width: min(400px, 100%); background: #FFFFFF; color: #1A1D21; border: 1px solid #E3E6EA; border-radius: 6px;
  padding: 28px; position: relative; display: grid; gap: 16px;
  
}
.brand { margin: 0; color: #4C2A73; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 0; font-size: 17px; font-weight: 600; }
label { display: grid; gap: 4px; font-size: 13px; font-weight: 500; color: #1A1D21; }
input {
  min-height: 32px; padding: 0 12px; border: 1px solid #D0D5DD; border-radius: 6px;
  font: inherit; font-size: 13px; color: #1A1D21; background: #fff;
}
input:focus-visible { outline: 2px solid #4C2A73; outline-offset: 1px; border-color: #4C2A73; }
.error { margin: 0; padding: 8px 12px; background: #FFFFFF; border: 1px solid #E3E6EA; color: #B42318; border-left: 2px solid #B42318; border-radius: 5px; font-size: 13px; line-height: 1.45; }
.notice { margin: 0; padding: 8px 12px; background: #FFFFFF; border: 1px solid #E3E6EA; color: #1A1D21; border-left: 2px solid #067647; border-radius: 5px; font-size: 13px; line-height: 1.45; }
.submit {
  min-height: 32px; border: 0; border-radius: 6px; background: #4C2A73; color: #fff;
  font: inherit; font-weight: 600; font-size: 13px; cursor: pointer;
}
.submit:hover { background: #3A1F5C; }
nav { display: flex; gap: 8px; flex-wrap: wrap; }
nav button {
  border: 0; background: none; color: #4C2A73; font: inherit; font-weight: 500; font-size: 13px;
  cursor: pointer; padding: 6px 2px; min-height: 32px; text-decoration: underline; text-underline-offset: 3px;
}
</style>
