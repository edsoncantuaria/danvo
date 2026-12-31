/// <reference types="vite/client" />
/// <reference types="unplugin-icons/types/vue" />
declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
declare module "jsbarcode" {
  const JsBarcode: (el: Element, value: string, options?: Record<string, unknown>) => void;
  export default JsBarcode;
}
