import { MapboxView } from "./mapbox-view";
import { MapboxViewMarker } from "./mapbox-view-marker";

MapboxView.define();
MapboxViewMarker.define();

export { MapboxView, MapboxViewMarker };

declare global {
  type TMapboxViewElement = typeof MapboxView.CustomElement;
  type TMapboxViewMarkerElement = typeof MapboxViewMarker.CustomElement;
  interface HTMLMapboxViewElement extends TMapboxViewElement {}
  interface HTMLMapboxViewMarkerElement extends TMapboxViewMarkerElement {}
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
