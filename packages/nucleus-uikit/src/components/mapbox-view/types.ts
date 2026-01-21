// MUST ONLY EVER IMPORT mapbox-gl as `type`, as we do not want to bundle this...
import type mapboxgl from "mapbox-gl/dist/mapbox-gl.d.ts";
import type { CameraOptions, MapTouchEvent, AnimationOptions } from "mapbox-gl/dist/mapbox-gl.d.ts";

export type TMapboxgl = typeof mapboxgl;
export type TMapboxglMarkerOptions = mapboxgl.MarkerOptions;
export type TMapTouchEvent = MapTouchEvent;
export type TCameraOptions = CameraOptions;
export type TAnimationOptions = AnimationOptions;
export type MapInstance = InstanceType<TMapboxgl["Map"]>;

export interface LayerSource {
  type: string;
  data?: any;
  url?: string;
  tiles?: string[];
  [key: string]: any;
}

export interface LayerConfig {
  source: LayerSource;
  layer: {
    type: string;
    paint?: Record<string, any>;
    layout?: Record<string, any>;
    filter?: any[];
    [key: string]: any;
  };
}

export interface LayersConfig {
  [layerId: string]: LayerConfig;
}