import { MapboxView } from "./mapbox-view";
import { MapboxViewMarker } from "./mapbox-view-marker";

MapboxView.define();
MapboxViewMarker.define();

export { MapboxView, MapboxViewMarker };

declare global {
  type HTMLMapboxViewElement = typeof MapboxView.Element;
  type HTMLMapboxViewMarkerElement = typeof MapboxViewMarker.Element;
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
