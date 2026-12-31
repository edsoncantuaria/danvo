import { computed, ref } from "vue";
import { en } from "./locales/en";
import type { Dict } from "./locales/en";
import { es } from "./locales/es";
import { pt } from "./locales/pt";

export type Locale = "pt" | "en" | "es";
export type { Dict };

export const dictionaries: Record<Locale, Dict> = { en, pt, es };
export const localeTag: Record<Locale, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };
export const localeOptions = [
  { value: "en", label: "English (US)", flag: "/flags/us.svg", code: "EN" },
  { value: "pt", label: "Português (Brasil)", flag: "/flags/br.svg", code: "PT" },
  { value: "es", label: "Español (España)", flag: "/flags/es.svg", code: "ES" },
];

/** Sem escolha salva, a interface abre em inglês. */
function initialLocale(): Locale {
  const saved = localStorage.getItem("danvo-locale");
  return saved === "en" || saved === "es" || saved === "pt" ? saved : "en";
}
export const locale = ref<Locale>(initialLocale());
export const t = computed(() => dictionaries[locale.value]);
export const tag = computed(() => localeTag[locale.value]);
export function setLocale(next: Locale): void {
  locale.value = next;
  localStorage.setItem("danvo-locale", next);
  document.documentElement.lang = localeTag[next];
}

/** Interpola `{nome}` em textos do dicionário. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ""));
}
