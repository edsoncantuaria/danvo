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
.auth-wrap { min-height: calc(100dvh - 57px); display: grid; place-items: center; padding: 24px 16px 90px; background: #270B38; }
.auth {
  width: min(430px, 100%); background: #F8F7FA; color: #17121D; border-radius: 4px 14px 14px 4px;
  padding: 30px 30px 30px 42px; position: relative; display: grid; gap: 16px;
  box-shadow: 0 18px 44px rgb(0 0 0 / .35);
}
.auth::before {
  content: ""; position: absolute; left: 11px; top: 14px; bottom: 14px; width: 8px;
  background-image: radial-gradient(circle, #ECE9EF 3.2px, transparent 3.6px);
  background-size: 8px 18px; background-repeat: repeat-y; border-right: 1px dashed #CFC8DA;
}
.brand { margin: 0; color: #5B2A86; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; font-size: 12px; }
h1 { margin: 0; font-size: 26px; }
label { display: grid; gap: 6px; font-size: 13px; font-weight: 650; color: #3A3542; }
input {
  min-height: 46px; padding: 0 14px; border: 1px solid #CFC8DA; border-radius: 7px;
  font: inherit; font-size: 16px; color: #17121D; background: #fff;
}
input:focus-visible { outline: 2px solid #FF7A9E; outline-offset: 1px; border-color: #5B2A86; }
.error { margin: 0; padding: 11px 14px; background: #FBE9EE; color: #A4133C; border-left: 4px solid #A4133C; border-radius: 6px; font-size: 14px; line-height: 1.45; }
.notice { margin: 0; padding: 11px 14px; background: #EDE6F5; color: #3D1454; border-left: 4px solid #5B2A86; border-radius: 6px; font-size: 14px; line-height: 1.45; }
.submit {
  min-height: 50px; border: 0; border-radius: 8px; background: #5B2A86; color: #fff;
  font: inherit; font-weight: 750; font-size: 16px; cursor: pointer;
}
.submit:hover { background: #3D1454; }
nav { display: flex; gap: 8px; flex-wrap: wrap; }
nav button {
  border: 0; background: none; color: #5B2A86; font: inherit; font-weight: 650; font-size: 14px;
  cursor: pointer; padding: 8px 6px; min-height: 40px; text-decoration: underline; text-underline-offset: 3px;
}
</style>
