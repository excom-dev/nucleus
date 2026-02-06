import { ProviderLocalstorage } from "./provider-localstorage";

ProviderLocalstorage.define();

export { ProviderLocalstorage };

type T_HTMLProviderLocalstorageElement =
  typeof ProviderLocalstorage.CustomElement;
declare global {
  interface HTMLProviderLocalstorageElement extends T_HTMLProviderLocalstorageElement {}
  interface Window {
    HTMLProviderLocalstorageElement: HTMLProviderLocalstorageElement;
  }
  interface HTMLElementTagNameMap {
    "provider-localstorage": HTMLProviderLocalstorageElement;
  }
}
export type { HTMLProviderLocalstorageElement };
