import type mapboxgl from "mapbox-gl";
import type { MapTouchEvent } from "mapbox-gl";

export type TMapboxgl = typeof mapboxgl;
export type TMapboxglMarkerOptions = mapboxgl.MarkerOptions;
export type TMapTouchEvent = MapTouchEvent;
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