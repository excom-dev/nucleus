import { Nucleus } from "../../nucleus";
import mapboxgl, { CameraOptions, AnimationOptions } from "mapbox-gl";
import type { MapTouchEvent } from "mapbox-gl";
import css from "mapbox-gl/dist/mapbox-gl.css?inline";
import {
  deleteUndefined,
  EASINGS,
  parseCoordsFromTokens,
  queueTask,
} from "./utils";
import { createElement } from "../../common";
import type { MapInstance, TMapboxgl } from "./types";

const CONFIG = {
  tag: "mapbox-view",
  mirror: {
    tag: "div",
    shadow: "open",
  },
  props: {
    containerElement: "element",
    mapBox: "object",
    mapInstance: "object",
    accessToken: "string",
    mapStyle: "string",
    isMoved: "boolean",
    centerCoords: "tokens",
    centerCoordsTolerance: "number",
    centerZoom: "number",
    centerZoomTolerance: "number",
    centerPitch: "number",
    centerPitchTolerance: "number",
    centerBearing: "number",
    centerBearingTolerance: "number",
    activeCoords: "tokens",
    activeZoom: "number",
    activePitch: "number",
    activeBearing: "number",
    camOffset: "tokens",
    camAnimation: "string",
    camAnimationDuration: "number",
    camAnimationOffset: "tokens",
    camAnimationEssential: "boolean",
    loadedCallback: "effector",
    calcIsMoved: "effector",
    timerId: "number",
    isDragging: "boolean",
    clickholdMs: "number",
    emitClickhold: "effector",
    mousedownCb: "effector",
    mouseupCb: "effector",
    dragstartCb: "effector",
    dragendCb: "effector",
    droppedPin: "object",
  },
} as const;
export const MapboxView = Nucleus<
  {
    mapBox: TMapboxgl | null;
    mapInstance: MapInstance | null;
  },
  typeof CONFIG
>(CONFIG);

type PartialProps = Partial<(typeof MapboxView)["Props"]>;

const centerCameraOpts = (
  el: PartialProps | HTMLMapboxViewElement
): CameraOptions => {
  const coords = parseCoordsFromTokens(el.centerCoords, el.camOffset) || [0, 0];
  return deleteUndefined({
    center: coords, // starting position [lng, lat]. Note that lat must be set between -90 and 90
    zoom: el.centerZoom || 1, // starting zoom
    pitch: el.centerPitch || 0, // pitch in degrees
    bearing: el.centerBearing || 0, // bearing in degrees
  });
};
const activeCameraOpts = (
  el: PartialProps | HTMLMapboxViewElement
): CameraOptions => {
  const coords = parseCoordsFromTokens(el.activeCoords, el.camOffset) ||
    parseCoordsFromTokens(el.centerCoords, el.camOffset) || [0, 0];
  return deleteUndefined({
    center: coords,
    zoom: el.activeZoom ?? undefined,
    pitch: el.activePitch ?? undefined,
    bearing: el.activeBearing ?? undefined,
  });
};
const shouldAnimate = (el: PartialProps | HTMLMapboxViewElement): boolean => {
  return !!(
    typeof el.camAnimation === "string" ||
    el.camAnimationDuration ||
    el.camAnimationOffset?.length ||
    el.camAnimationEssential
  );
};
const animateCameraOpts = (
  el: PartialProps | HTMLMapboxViewElement
): AnimationOptions => {
  return deleteUndefined({
    // even if cam-animate="", will animate default
    animate: shouldAnimate(el),
    easing: EASINGS[el.camAnimation] || EASINGS["ease-out-quint"],
    duration: el.camAnimationDuration || undefined,
    offset: (el.camAnimationOffset?.length === 2
      ? el.camAnimationOffset.map((n) => Number(n))
      : undefined) as [number, number],
    essential: el.camAnimationEssential || undefined,
  });
};
const checkMapMoved = (el: PartialProps | HTMLMapboxViewElement): boolean => {
  if (!el.mapInstance) return false;
  const opts = centerCameraOpts(el);
  const camCoords = el.mapInstance?.getCenter();
  const coordsTolerance = el.centerCoordsTolerance || 0.0005;
  const zoomTolerance = el.centerZoomTolerance || 0.5;
  const pitchTolerance = el.centerPitchTolerance || 0;
  const bearingTolerance = el.centerBearingTolerance || 0;
  return !(
    Math.abs(camCoords.lng - opts.center[0]) <= coordsTolerance &&
    Math.abs(camCoords.lat - opts.center[1]) <= coordsTolerance &&
    Math.abs(el.mapInstance.getZoom() - opts.zoom) <= zoomTolerance &&
    Math.abs(el.mapInstance.getPitch() - opts.pitch) <= pitchTolerance &&
    Math.abs(el.mapInstance.getBearing() - opts.bearing) <= bearingTolerance
  );
};

MapboxView.onConstructed((el) => ({
  mousedownCb: (e: MapTouchEvent) => {
    return (
      !el.isDragging && {
        timerId: setTimeout(() => el.emitClickhold(e.lngLat), el.clickholdMs),
      }
    );
  },
  mouseupCb: () => {
    clearTimeout(el.timerId);
  },
  dragstartCb: () => {
    clearTimeout(el.timerId);
    return {
      isDragging: true,
    };
  },
  dragendCb: () => {
    return {
      isDragging: false,
    };
  },
  emitClickhold: (lngLat) => {
    return {
      emit: [
        "mapbox-view-clickhold",
        {
          detail: lngLat,
        },
      ],
    };
  },
  loadedCallback: () => ({
    emit: ["mapbox-view-loaded"],
  }),
  calcIsMoved: (override: boolean) => ({
    isMoved: override ?? checkMapMoved(el),
  }),
  mapBox: mapboxgl,
}))
  .onConnected(() => {
    const style = createElement("style", { textContent: css });
    const div = createElement("div", { style: "height: 100%; width: 100%;" });
    return {
      mirror: {
        append: [style, div],
      },
      containerElement: div,
    };
  })
  .onPropSet(["accessToken", "containerElement"], (el) => {
    if (el.containerElement && el.accessToken) {
      mapboxgl.accessToken = el.accessToken;
      const mapInstance = new mapboxgl.Map({
        container: el.containerElement,
        style: el.mapStyle || undefined,
        ...centerCameraOpts(el),
      });
      mapInstance.on("movestart", () => {
        // eagerly presume map will move
        el.calcIsMoved(true);
      });
      mapInstance.on("moveend", () => {
        // final determination if map moved
        el.calcIsMoved();
      });
      return {
        // TODO support dark mode
        mapInstance,
      };
    }
  })
  .onPropSet("mapInstance", ({ mapInstance, loadedCallback }) => {
    mapInstance.on("load", () => loadedCallback());
  })
  .onPropSet(
    "centerCoords",
    ({ centerCoords, activeCoords, camOffset, isMoved, mapInstance }) => {
      const coords = parseCoordsFromTokens(centerCoords, camOffset);
      if (coords) {
        queueTask(
          mapInstance,
          (m) => !isMoved && !activeCoords.length && m.setCenter(coords)
        );
      }
    }
  )
  .onPropSet(
    "centerZoom",
    ({ centerZoom, activeZoom, isMoved, mapInstance }) => {
      queueTask(
        mapInstance,
        (m) => !isMoved && !activeZoom && m.setZoom(centerZoom)
      );
    }
  )
  .onPropSet(
    "centerPitch",
    ({ centerPitch, activePitch, isMoved, mapInstance }) => {
      queueTask(
        mapInstance,
        (m) => !isMoved && !activePitch && m.setPitch(centerPitch)
      );
    }
  )
  .onPropSet(
    "centerBearing",
    ({ centerBearing, activeBearing, isMoved, mapInstance }) => {
      queueTask(
        mapInstance,
        (m) => !isMoved && !activeBearing && m.setBearing(centerBearing)
      );
    }
  )
  .onEvent("mapbox-view-recenter", ({ currentTarget }) => {
    if (currentTarget.isMoved) {
      queueTask(currentTarget.mapInstance, (m) => {
        m.flyTo({
          ...centerCameraOpts(currentTarget),
          ...animateCameraOpts(currentTarget),
        });
        return currentTarget.calcIsMoved(false);
        // eagerly presume map will go back to center
      });
    }
  })
  .onEvent("mapbox-view-reactive", ({ currentTarget }) => {
    queueTask(currentTarget.mapInstance, (m) => {
      m.flyTo({
        ...activeCameraOpts(currentTarget),
        ...animateCameraOpts(currentTarget),
      });
      // eagerly presume map is off center
      return currentTarget.calcIsMoved(true);
    });
  })
  .onPropChanged(
    ["clickholdMs", "mapInstance"],
    ({
      clickholdMs,
      mapInstance,
      mousedownCb,
      mouseupCb,
      dragstartCb,
      dragendCb,
    }) => {
      if (mapInstance) {
        mapInstance.off("mousedown", mousedownCb);
        mapInstance.off("mouseup", mouseupCb);
        mapInstance.off("dragstart", dragstartCb);
        mapInstance.off("dragend", dragendCb);
        if (clickholdMs) {
          mapInstance.on("mousedown", mousedownCb);
          mapInstance.on("mouseup", mouseupCb);
          mapInstance.on("dragstart", dragstartCb);
          mapInstance.on("dragend", dragendCb);
        }
      }
    }
  )
  .onPropSet("droppedPin", (_, { oldValue }) => {
    if (oldValue) {
      oldValue.remove();
    }
  })
  .onPropChanged("activeZoom", (el) => {
    queueTask(el.mapInstance, (m) => {
      m.flyTo({
        ...activeCameraOpts(el),
        ...animateCameraOpts(el),
      });
      // eagerly presume map is off center
      return el.calcIsMoved(true);
    });
  })
  .onEvent("mapbox-view-zoom-in", ({ currentTarget }) => ({
    activeZoom: (currentTarget.activeZoom ?? currentTarget.centerZoom ?? 1) + 1,
  }))
  .onEvent("mapbox-view-zoom-out", ({ currentTarget }) => ({
    activeZoom: (currentTarget.activeZoom ?? currentTarget.centerZoom ?? 1) - 1,
  }))
  .onDisconnected(({ mapInstance, shadowRoot }) => {
    shadowRoot.innerHTML = "";
    if (mapInstance) {
      mapInstance.remove();
    }
  });
