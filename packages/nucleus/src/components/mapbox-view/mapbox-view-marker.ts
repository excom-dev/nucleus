import { Nucleus } from "../../nucleus";
import mapboxgl, { MarkerOptions } from "mapbox-gl";
import { selectRef } from "../../common";
import {
  deleteUndefined,
  parseCoordsFromTokens,
  queueTask,
  parseNumsFromTokens,
} from "./utils";

const CONFIG = {
  tag: "mapbox-view-marker",
  props: {
    mapRef: "string",
    mapElement: "element",
    markerInstance: "object",
    markerElement: "element",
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
    panEvents: "tokens",
    panBoundaries: "tokens",
    panToMarker: "effector",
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

MapboxViewMarker.onConstructed((el) => ({
  panToMarker: () => {
    const markerRect = (el.markerElement as Element).getBoundingClientRect?.();
    const mapRect = (el.mapElement as Element).getBoundingClientRect?.();
    const panBoundaries = parseNumsFromTokens(el.panBoundaries);
    const isTop =
      markerRect.top < mapRect.height * ((panBoundaries[0] ?? 15) / 100);
    const isRight =
      markerRect.right > mapRect.width * (1 - (panBoundaries[1] ?? 15) / 100);
    const isBottom =
      markerRect.bottom > mapRect.height * (1 - (panBoundaries[2] ?? 15) / 100);
    const isLeft =
      markerRect.left < mapRect.width * ((panBoundaries[3] ?? 15) / 100);
    if (isTop || isRight || isBottom || isLeft) {
      return {
        mapElement: {
          activeCoords: el.pinCoords,
          emit: ["mapbox-view-reactive"],
        },
        emit: ["mapbox-view-marker-click", { bubbles: true }],
      };
    } else {
      return { emit: ["mapbox-view-marker-click", { bubbles: true }] };
    }
  },
}))
  .onConnected((el) => {
    const mapElement = selectRef(
      el,
      el.mapRef || "mapbox-view"
    ) as HTMLMapboxViewElement;
    if (mapElement) {
      return {
        mapElement,
      };
    }
  })
  .onDisconnected(({ markerInstance }) => {
    if (markerInstance) {
      markerInstance.remove();
    }
  })
  .onPropSet("mapRef", (el) => {
    if (!el.mapElement) {
      const mapElement = selectRef(el, el.mapRef) as HTMLMapboxViewElement
      if (mapElement) {
        return {
          mapElement
        };
      }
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
        markerElement: markerInstance.getElement(),
      };
    }
  })
  .onPropChanged(
    ["markerElement", "panEvents"],
    ({ markerElement, panToMarker, panEvents }, { name, oldVal }) => {
      if (markerElement) {
        return {
          markerElement: {
            toggleListeners: [
              ["click", panToMarker, !panEvents.length],
              ...panEvents.map((k) => [k, panToMarker, true]),
              ...(name === "panEvents"
                ? oldVal.map((k) => [k, panToMarker, false])
                : []),
            ],
          },
        };
      }
    }
  )
  .onEvent("click", () => {
    return {
      panToMarker: [],
    };
  });
