import { ProviderFetch } from "./provider-fetch";

ProviderFetch.define();

export { ProviderFetch };

declare global {
  type HTMLProviderFetchElement = typeof ProviderFetch.Element;
  interface Window {
    HTMLProviderFetchElement: HTMLProviderFetchElement;
  }
  interface HTMLElementTagNameMap {
    "provider-fetch": HTMLProviderFetchElement;
  }
}
export type { HTMLProviderFetchElement };
