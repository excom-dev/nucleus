import { ProviderLocalstorage } from "./provider-localstorage";

ProviderLocalstorage.define();

export { ProviderLocalstorage };

declare global {
  type HTMLProviderLocalstorageElement = typeof ProviderLocalstorage.Element;
  interface Window {
    HTMLProviderLocalstorageElement: HTMLProviderLocalstorageElement;
  }
  interface HTMLElementTagNameMap {
    "provider-localstorage": HTMLProviderLocalstorageElement;
  }
}
export type { HTMLProviderLocalstorageElement };
