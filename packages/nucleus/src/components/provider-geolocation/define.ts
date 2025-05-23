import { ProviderGeolocation } from "./provider-geolocation";

ProviderGeolocation.define();

export { ProviderGeolocation };

declare global {
  type HTMLProviderGeolocationElement = typeof ProviderGeolocation.Element;
  interface Window {
    HTMLProviderGeolocationElement: HTMLProviderGeolocationElement;
  }
  interface HTMLElementTagNameMap {
    "provider-geolocation": HTMLProviderGeolocationElement;
  }
}
export type { HTMLProviderGeolocationElement };
