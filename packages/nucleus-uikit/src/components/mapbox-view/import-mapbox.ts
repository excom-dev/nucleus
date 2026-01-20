import type mapboxgl from "mapbox-gl";
import { TMapboxgl } from "./types";

export let MAPBOX: TMapboxgl | undefined = undefined;
export let MAPBOX_IMPORT_PROMISE: Promise<TMapboxgl> | undefined = undefined;

export function importMapbox(): Promise<TMapboxgl> {
  if (!MAPBOX_IMPORT_PROMISE) {
    MAPBOX_IMPORT_PROMISE = import("mapbox-gl").then((mod) => {
      MAPBOX = mod.default;
      return mod.default;
    });
  }
  return MAPBOX_IMPORT_PROMISE;
}

let MAPBOX_CSS_IMPORT_PROMISE: Promise<string> | undefined = undefined;
export function importMapboxCss(): Promise<string> {
  if (!MAPBOX_CSS_IMPORT_PROMISE) {
    // @ts-ignore ?inline is for vite
    MAPBOX_CSS_IMPORT_PROMISE = import("mapbox-gl/dist/mapbox-gl.css?inline").then((mod) => {
      return mod.default;
    });
  }
  return MAPBOX_CSS_IMPORT_PROMISE;
}