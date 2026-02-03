import { ProviderFetch } from "./provider-fetch";

ProviderFetch.define();

export { ProviderFetch };

declare global {
  type TProviderFetchElement = typeof ProviderFetch.CustomElement;
  interface HTMLProviderFetchElement extends TProviderFetchElement {}
  interface Window {
    HTMLProviderFetchElement: HTMLProviderFetchElement;
  }
  interface HTMLElementTagNameMap {
    "provider-fetch": HTMLProviderFetchElement;
  }
}
export type { HTMLProviderFetchElement };
