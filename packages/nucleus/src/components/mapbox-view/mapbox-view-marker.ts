import { Nucleus } from "../../nucleus";
import mapboxgl, { MarkerOptions } from "mapbox-gl";
import { selectRef } from "../../common";
import {
  deleteUndefined,
  parseCoordsFromTokens,
  queueTask,
  parseNumsFromTokens,
} from "./utils";

// Ugly syntax until partial type inference is implemented: https://github.com/Microsoft/TypeScript/pull/26349
const CONFIG = {
  tag: "mapbox-view-marker",
  props: {
    mapRef: "string",
    mapElement: "element",
    mapInstance: "object",
    markerInstance: "object",
    markerElement: "element",
    pinTag: "string",
    pinDataText: "string",
    pinDataPopoverText: "string",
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
    blurCallback: "effector",
    singletonName: "string",
    singletonCallback: "effector",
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
  return deleteUndefined({
    element: el.pinTag ? document.createElement(el.pinTag) : undefined,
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
    const panBoundaries = parseNumsFromTokens(el.panBoundaries) || [
      15, 15, 15, 15,
    ];
    const isTop = markerRect.top < mapRect.height * (panBoundaries[0] / 100);
    const isRight =
      markerRect.right > mapRect.width * (1 - panBoundaries[1] / 100);
    const isBottom =
      markerRect.bottom > mapRect.height * (1 - panBoundaries[2] / 100);
    const isLeft = markerRect.left < mapRect.width * (panBoundaries[3] / 100);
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
  blurCallback: () => ({
    emit: ["mapbox-view-marker-blur"],
  }),
  singletonCallback: ({ detail }) => {
    if (
      el !== detail &&
      el.singletonName &&
      detail?.singletonName &&
      el.singletonName === detail?.singletonName
    ) {
      el.markerElement?.classList.remove("is-active");
    }
  },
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
    ({ markerInstance, pinClass }, previous) => {
      if (markerInstance) {
        if (previous?.pinClass) {
          previous.pinClass
            .split(" ")
            .forEach((c) => markerInstance.removeClassName(c));
        }
        pinClass?.split(" ")?.forEach((c) => markerInstance.addClassName(c));
      }
    }
  )
  .onPropChanged(
    ["markerElement", "pinDataText"],
    ({ markerElement, pinDataText }) => {
      if (markerElement) {
        return {
          markerElement: {
            setAttribute: ["data-text", pinDataText || ""],
          },
        };
      }
    }
  )
  .onPropChanged(
    ["markerElement", "pinDataPopoverText"],
    ({ markerElement, pinDataPopoverText }) => {
      if (markerElement) {
        return {
          markerElement: {
            setAttribute: ["data-popover-text", pinDataPopoverText || ""],
          },
        };
      }
    }
  )
  .onPropChanged(
    ["markerElement", "focusEvents"],
    ({ markerElement, handleMarkerClick, focusEvents }, previous) => {
      if (markerElement) {
        return {
          markerElement: {
            toggleListeners: [
              ...focusEvents.map((k) => [k, handleMarkerClick, true]),
              ...(previous?.focusEvents
                ? previous.focusEvents.map((k) => [k, handleMarkerClick, false])
                : []),
            ],
          },
        };
      }
    }
  )
  .onEvent("mapbox-view-marker-focus-trigger", (_, e) => {
    e.stopPropagation();
    return {
      panToMarker: [],
    };
  })
  .onEventDefault("mapbox-view-marker-focus", ({ markerElement }) => {
    markerElement?.classList.add("is-active");
    return {
      broadcast: ["mapbox-view-marker-focus", { detail: markerElement }],
    };
  })
  .onEvent("mapbox-view-marker-blur-trigger", (_, e) => {
    e.stopPropagation();
    return {
      emit: ["mapbox-view-marker-blur"],
    };
  })
  .onEventDefault("mapbox-view-marker-blur", ({ markerElement }) => {
    markerElement?.classList.remove("is-active");
  })
  .onPropChanged("blurOnMapClick", ({ blurOnMapClick, blurCallback }) => ({
    toggleBroadcastListeners: [
      ["mapbox-view-clicked", blurCallback, !!blurOnMapClick],
    ],
  }))
  .onPropChanged("singletonName", ({ singletonName, singletonCallback }) => ({
    toggleBroadcastListeners: [
      ["mapbox-view-marker-focus", singletonCallback, !!singletonName],
    ],
  }));
