import { MapboxView } from "./mapbox-view";
import { MapboxViewMarker } from "./mapbox-view-marker";

MapboxView.define();
MapboxViewMarker.define();

export { MapboxView, MapboxViewMarker };

type T_HTMLMapboxViewElement = typeof MapboxView.CustomElement
type T_HTMLMapboxViewMarkerElement = typeof MapboxViewMarker.CustomElement
declare global {
  interface HTMLMapboxViewElement extends T_HTMLMapboxViewElement {}
  interface HTMLMapboxViewMarkerElement extends T_HTMLMapboxViewMarkerElement {}
  interface Window {
    HTMLMapboxViewElement: HTMLMapboxViewElement;
    HTMLMapboxViewMarkerElement: HTMLMapboxViewMarkerElement;
  }
  interface HTMLElementTagNameMap {
    "mapbox-view": HTMLMapboxViewElement;
    "mapbox-view-marker": HTMLMapboxViewMarkerElement;
  }
}
export type { HTMLMapboxViewElement, HTMLMapboxViewMarkerElement };
