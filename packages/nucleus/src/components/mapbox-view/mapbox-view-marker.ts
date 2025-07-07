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
    mapInstance: "object",
    markerInstance: "object",
    markerElement: "element",
    pinTag: "string",
    pinClass: "string",
    pinCoords: "tokens",
    pinOffset: "tokens",
    pinAnchor: "string",
    pinColor: "string",
    pinScale: "number",
    pinDraggable: "boolean",
    pinClickTolerance: "number",
    pinRotation: "number",
    pinRotationAlignment: "string",
    pinPitchAlignment: "string",
    pinOccludedOpacity: "number",
    focusEvents: "tokens",
    panBoundaries: "tokens",
    panToMarker: "effector",
    handleMarkerClick: "effector",
    blurOnMapClick: "boolean",
    setMapElement: "effector",
    setMapAndMarker: "effector",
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
  let markerDom: HTMLElement | undefined;

  // If el is the custom element, look for a <mapbox-view-marker-content> child
  if (el && (el as HTMLElement).querySelector) {
    const markerContentEl = (el as HTMLElement).querySelector("mapbox-view-marker-content");
    if (markerContentEl) {
      markerDom = markerContentEl.firstElementChild
        ? markerContentEl.firstElementChild.cloneNode(true) as HTMLElement
        : markerContentEl.cloneNode(true) as HTMLElement;
    }
  }
  // Fallback: create pinTag element if no custom content provided
  if (!markerDom && el.pinTag) {
    markerDom = document.createElement(el.pinTag);
  }

  return deleteUndefined({
    element: markerDom,
    offset: parseCoordsFromTokens(el.pinOffset),
    color: el.pinColor,
    scale: el.pinScale,
    anchor: el.pinAnchor,
    draggable: el.pinDraggable,
    rotation: el.pinRotation,
    rotationAlignment: el.pinRotationAlignment,
    pitchAlignment: el.pinPitchAlignment,
    occludedOpacity: el.pinOccludedOpacity,
    className: el.pinClass,
  });
};

MapboxViewMarker.onConstructed((el) => ({
  panToMarker: () => {
    const markerRect = (el.markerElement as Element).getBoundingClientRect?.();
    const mapRect = (el.mapElement as Element).getBoundingClientRect?.();
    const panBoundaries = parseNumsFromTokens(el.panBoundaries) || [15, 15, 15, 15];
    const isTop =
      markerRect.top < mapRect.height * (panBoundaries[0] / 100);
    const isRight =
      markerRect.right > mapRect.width * (1 - panBoundaries[1] / 100);
    const isBottom =
      markerRect.bottom > mapRect.height * (1 - panBoundaries[2] / 100);
    const isLeft =
      markerRect.left < mapRect.width * (panBoundaries[3] / 100);
    return [
      (isTop || isRight || isBottom || isLeft) && {
        mapElement: {
          activeCoords: el.pinCoords,
          emit: ["mapbox-view-reactive"],
        },
      },
      {
        emit: ["mapbox-view-marker-focus"],
      },
    ];
  },
  handleMarkerClick: (e: Event) => {
    if (el.blurOnMapClick) {
      e.stopPropagation();
    }
    return [{ panToMarker: [] }, { emit: ["mapbox-view-marker-interacted"] }];
  },
  setMapElement: () => {
    if (!el.mapElement) {
      const mapElement = selectRef(
        el,
        el.mapRef || "mapbox-view"
      ) as HTMLMapboxViewElement;
      if (mapElement) {
        setTimeout(
          () => queueTask(mapElement.mapInstance, el.setMapAndMarker),
          0
        );
        return {
          mapElement,
        };
      }
    }
  },
  setMapAndMarker: (mapInstance: HTMLMapboxViewElement["mapInstance"]) => ({
    mapInstance,
    markerInstance: new mapboxgl.Marker(markerOpts(el)),
  }),
}))
  .onConnected(() => ({
    setMapElement: [],
  }))
  .onPropSet("mapRef", () => ({
    setMapElement: [],
  }))
  .onDisconnected(({ markerInstance }) => {
    if (markerInstance) {
      markerInstance.remove();
    }
    return {
      mapElement: null,
      mapInstance: null,
      markerInstance: null,
      markerElement: null,
    };
  })
  .onPropSet(
    ["pinCoords", "markerInstance"],
    ({ pinCoords, markerInstance, mapInstance, markerElement }) => {
      const coords = parseCoordsFromTokens(pinCoords);
      if (markerInstance && coords) {
        markerInstance.setLngLat(coords);
        markerInstance.addTo(mapInstance);
        return (
          !markerElement && {
            markerElement: markerInstance.getElement(),
          }
        );
      }
    }
  )
  .onPropChanged(
    ["markerInstance", "pinClass"],
    ({ markerInstance, pinClass }, { name, oldValue }) => {
      if (markerInstance) {
        if (name === "pinClass") {
          oldValue
            ?.split(" ")
            ?.forEach((c) => markerInstance.removeClassName(c));
        }
        pinClass?.split(" ")?.forEach((c) => markerInstance.addClassName(c));
      }
    }
  )
  .onPropChanged(
    ["markerElement", "focusEvents"],
    ({ markerElement, handleMarkerClick, focusEvents }, { name, oldValue }) => {
      if (markerElement) {
        return {
          markerElement: {
            toggleListeners: [
              ...focusEvents.map((k) => [k, handleMarkerClick, true]),
              ...(name === "focusEvents"
                ? oldValue.map((k) => [k, handleMarkerClick, false])
                : []),
            ],
          },
        };
      }
    }
  )
  .onEvent("mapbox-view-marker-focus-trigger", (e) => {
    e.stopPropagation();
    return {
      panToMarker: [],
    };
  })
  .onEventDefault("mapbox-view-marker-focus", (e) => {
    e.target.markerElement?.classList.add("is-active");
  })
  .onEvent("mapbox-view-marker-blur-trigger", (e) => {
    e.stopPropagation();
    return {
      emit: ["mapbox-view-marker-blur"],
    };
  })
  .onEventDefault("mapbox-view-marker-blur", (e) => {
    e.target.markerElement?.classList.remove("is-active");
  })
  .onBroadcast("mapbox-view-clicked", (el) => {
    if (el.blurOnMapClick) {
      return {
        emit: ["mapbox-view-marker-blur"],
      };
    }
  });
