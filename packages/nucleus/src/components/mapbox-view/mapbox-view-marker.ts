import { Nucleus } from "../../nucleus";
import mapboxgl, { MarkerOptions } from "mapbox-gl";
import { selectRef } from "../../common";
import { deleteUndefined, parseCoordsFromTokens, queueTask } from "./utils";

const CONFIG = {
  tag: "mapbox-view-marker",
  props: {
    mapRef: "string",
    mapElement: "element",
    markerInstance: "object",
    pinCoords: "tokens",
    pinOffset: "tokens",
    pinColor: "string",
    pinScale: "number",
    pinDraggable: "boolean",
    pinClickTolerance: "number",
    pinRotation: "number",
    pinRotationAlignment: "string",
    pinPitchAlignment: "string",
    pinOccludedOpacity: "number",
  },
} as const;
type TMapboxgl = typeof mapboxgl;
type MarkerInstance = InstanceType<TMapboxgl["Marker"]>;
export const MapboxViewMarker = Nucleus<
  {
    mapElement: HTMLMapboxViewElement | null;
    markerInstance: MarkerInstance | null;
  },
  typeof CONFIG
>(CONFIG);
type PartialProps = Partial<(typeof MapboxViewMarker)["Props"]>;

const markerOpts = (el: PartialProps): MarkerOptions => {
  return deleteUndefined({
    offset: parseCoordsFromTokens(el.pinOffset),
    color: el.pinColor,
    scale: el.pinScale,
    draggable: el.pinDraggable,
    rotation: el.pinRotation,
    rotationAlignment: el.pinRotationAlignment,
    pitchAlignment: el.pinPitchAlignment,
    occludedOpacity: el.pinOccludedOpacity,
  });
};

MapboxViewMarker.onConnected((el) => {
  return {
    mapElement: selectRef(
      el,
      el.mapRef || "mapbox-view"
    ) as HTMLMapboxViewElement,
  };
})
  .onPropSet("mapRef", (el) => {
    if (!el.mapElement) {
      return {
        mapElement: selectRef(el, el.mapRef) as HTMLMapboxViewElement,
      };
    }
  })
  .onPropSet(["mapElement", "pinCoords"], (el) => {
    const coords = parseCoordsFromTokens(el.pinCoords);
    if (el.mapElement && coords && !el.markerInstance) {
      const { mapBox, mapInstance } = el.mapElement;
      const markerInstance = new mapBox.Marker(markerOpts(el)).setLngLat(
        coords
      );
      queueTask(mapInstance, (m) => markerInstance.addTo(m));
      return {
        markerInstance,
      };
    }
  })
  .onPropSet("markerInstance", ({ markerInstance, mapElement, pinCoords }) => {
    markerInstance.getElement().onclick = () => {
      mapElement.activeCoords = pinCoords;
      mapElement.dispatchEvent(new CustomEvent("mapbox-view-reactive"));
    };
  });
