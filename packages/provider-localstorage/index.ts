import { ProviderLocalstorage } from "./provider-localstorage";

ProviderLocalstorage.define();

export { ProviderLocalstorage };

declare global {
  type TProviderLocalstorageElement = typeof ProviderLocalstorage.CustomElement;
  interface HTMLProviderLocalstorageElement extends TProviderLocalstorageElement {}
  interface Window {
    HTMLProviderLocalstorageElement: HTMLProviderLocalstorageElement;
  }
  interface HTMLElementTagNameMap {
    "provider-localstorage": HTMLProviderLocalstorageElement;
  }
}
export type { HTMLProviderLocalstorageElement };
