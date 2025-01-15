import type mapboxgl from "mapbox-gl";
export type TMapboxgl = typeof mapboxgl;
export type MapInstance = InstanceType<TMapboxgl["Map"]>;