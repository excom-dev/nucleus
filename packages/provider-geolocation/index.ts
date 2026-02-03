import { ProviderGeolocation } from "./provider-geolocation";

ProviderGeolocation.define();

export { ProviderGeolocation };

declare global {
  type TProviderGeolocationElement = typeof ProviderGeolocation.CustomElement;
  interface HTMLProviderGeolocationElement extends TProviderGeolocationElement {}
  interface Window {
    HTMLProviderGeolocationElement: HTMLProviderGeolocationElement;
  }
  interface HTMLElementTagNameMap {
    "provider-geolocation": HTMLProviderGeolocationElement;
  }
}
export type { HTMLProviderGeolocationElement };
