import { GeolocationProvider } from "./geolocation-provider";

GeolocationProvider.define();

export { GeolocationProvider };

declare global {
  type HTMLGeolocationProviderElement = typeof GeolocationProvider.Element;
  interface Window {
    HTMLGeolocationProviderElement: HTMLGeolocationProviderElement;
  }
  interface HTMLElementTagNameMap {
    "geolocation-provider": HTMLGeolocationProviderElement;
  }
}
export type { HTMLGeolocationProviderElement };
