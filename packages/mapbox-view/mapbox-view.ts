// @ts-nocheck TODO fix this
import type {
  LayersConfig,
  MapInstance,
  TAnimationOptions,
  TCameraOptions,
  TMapboxgl,
  TMapTouchEvent,
} from "./src/types";
import {
  deleteUndefined,
  EASINGS,
  parseCoordsFromTokens,
  queueTask,
} from "./src/utils";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { createElement } from "@excom-dev/uikit-utils";
import { loadDependency } from "@excom-dev/uikit-utils/load-dependency";

type MapboxViewComponent = ReturnType<typeof Nucleus>;

export const MapboxView: MapboxViewComponent = Nucleus({
  tag: "mapbox-view",
  renderRoot: {
    tag: "div",
    shadow: "open",
  },
  props: {
    mapboxPromise: Promise as ConstructorType<Promise<TMapboxgl>>,
    containerElement: HTMLElement,
    mapInstance: Object as unknown as ConstructorType<MapInstance>,
    accessToken: String,
    mapStyle: String,
    isMoved: Boolean,
    centerCoords: DOMTokenList,
    centerCoordsTolerance: Number,
    centerZoom: Number,
    centerZoomTolerance: Number,
    centerPitch: Number,
    centerPitchTolerance: Number,
    centerBearing: Number,
    centerBearingTolerance: Number,
    activeCoords: DOMTokenList,
    activeZoom: Number,
    activePitch: Number,
    activeBearing: Number,
    minZoom: Number,
    maxZoom: Number,
    maxBounds: DOMTokenList,
    camOffset: DOMTokenList,
    camAnimation: String,
    camAnimationDuration: Number,
    camAnimationOffset: DOMTokenList,
    camAnimationEssential: Boolean,
    timerId: Number,
    isDragging: Boolean,
    clickholdMs: Number,
    droppedPin: Object,
    layers: Object as unknown as ConstructorType<LayersConfig>,
    activeLayer: String,
    visibleLayers: DOMTokenList,
  },
}).defineMethods({
  holdMousedownCb: (
    // @ts-ignore TODO defineMethods
    { isDragging, clickholdMs, emitClickhold },
    e: TMapTouchEvent,
  ) => {
    return (
      !isDragging &&
      clickholdMs && {
        timerId: setTimeout(
          () => emitClickhold(e.lngLat),
          clickholdMs,
        ) as unknown as number,
      }
    );
  },
  holdMouseupCb: ({ timerId }) => {
    if (timerId) clearTimeout(timerId);
  },
  holdDragstartCb: ({ timerId }) => {
    if (timerId) clearTimeout(timerId);
    return {
      isDragging: true,
    };
  },
  holdDragendCb: () => {
    return {
      isDragging: false,
    };
  },
  mapClickedCb: (_, e: TMapTouchEvent) => ({
    broadcast: ["mapbox-view-clicked", { detail: e }],
  }),
  emitClickhold: (_, lngLat) => {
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
  calcIsMoved: (element, override: boolean) => ({
    // @ts-ignore TODO defineMethods
    isMoved: override ?? checkMapMoved(element),
  }),
  layerChangedCb: (_, layerId: string) => {
    return {
      activeLayer: layerId,
      emit: ["mapbox-view-layer-changed", { detail: { layerId } }],
    };
  },
  toggleLayerCb: (_, layerId: string, visible: boolean) => {
    return {
      emit: ["mapbox-view-layer-toggled", { detail: { layerId, visible } }],
    };
  },
});

type PartialProps = Partial<(typeof MapboxView)["Props"]>;
type TMapboxViewElement = typeof MapboxView.CustomElement;

const centerCameraOpts = (
  el: PartialProps | TMapboxViewElement,
): TCameraOptions => {
  const coords = parseCoordsFromTokens(el.centerCoords, el.camOffset) || [0, 0];
  // Parse and validate maxBounds: must be an array of 4 finite numbers
  let maxBounds: [[number, number], [number, number]] | undefined = undefined;
  if (Array.isArray(el.maxBounds) && el.maxBounds.length === 4) {
    const nums = el.maxBounds.map((v) => Number(v));
    if (nums.every((v) => typeof v === "number" && isFinite(v))) {
      maxBounds = [
        [nums[0], nums[1]], // SW [lng, lat]
        [nums[2], nums[3]], // NE [lng, lat]
      ];
    }
  }
  return deleteUndefined({
    center: coords, // starting position [lng, lat]. Note that lat must be set between -90 and 90
    zoom: el.centerZoom || 1, // starting zoom
    pitch: el.centerPitch || 0, // pitch in degrees
    bearing: el.centerBearing || 0, // bearing in degrees
    minZoom: el.minZoom ?? 10, // or any default you want
    maxZoom: el.maxZoom ?? 20,
    maxBounds,
  });
};
const activeCameraOpts = (
  el: PartialProps | TMapboxViewElement,
): TCameraOptions => {
  const coords = parseCoordsFromTokens(el.activeCoords, el.camOffset) ||
    parseCoordsFromTokens(el.centerCoords, el.camOffset) || [0, 0];
  return deleteUndefined({
    center: coords,
    zoom: el.activeZoom ?? undefined,
    pitch: el.activePitch ?? undefined,
    bearing: el.activeBearing ?? undefined,
  });
};
const shouldAnimate = (el: PartialProps | TMapboxViewElement): boolean => {
  return !!(
    typeof el.camAnimation === "string" ||
    el.camAnimationDuration ||
    el.camAnimationOffset?.length ||
    el.camAnimationEssential
  );
};
const animateCameraOpts = (
  el: PartialProps | TMapboxViewElement,
): TAnimationOptions => {
  return deleteUndefined({
    // even if cam-animate="", will animate default
    animate: shouldAnimate(el),
    easing:
      (el.camAnimation && EASINGS[el.camAnimation]) ||
      EASINGS["ease-out-quint"],
    duration: el.camAnimationDuration || undefined,
    offset: (el.camAnimationOffset?.length === 2
      ? el.camAnimationOffset.map((n) => Number(n))
      : undefined) as [number, number],
    essential: el.camAnimationEssential || undefined,
  });
};
const checkMapMoved = (el: PartialProps | TMapboxViewElement): boolean => {
  if (!el.mapInstance) return false;
  const opts = centerCameraOpts(el);
  const camCoords = el.mapInstance?.getCenter();
  const coordsTolerance = el.centerCoordsTolerance || 0.0005;
  const zoomTolerance = el.centerZoomTolerance || 0.5;
  const pitchTolerance = el.centerPitchTolerance || 0;
  const bearingTolerance = el.centerBearingTolerance || 0;

  if (
    !opts.center ||
    opts.zoom === undefined ||
    opts.pitch === undefined ||
    opts.bearing === undefined
  ) {
    return false;
  }

  return !(
    Math.abs(camCoords.lng - opts.center[0]) <= coordsTolerance &&
    Math.abs(camCoords.lat - opts.center[1]) <= coordsTolerance &&
    Math.abs(el.mapInstance.getZoom() - opts.zoom) <= zoomTolerance &&
    Math.abs(el.mapInstance.getPitch() - opts.pitch) <= pitchTolerance &&
    Math.abs(el.mapInstance.getBearing() - opts.bearing) <= bearingTolerance
  );
};

MapboxView.onConnected((el) => {
  if (el.isMoving) return;
  const cssLink = createElement("link", {
    rel: "stylesheet",
    href: "https://api.mapbox.com/mapbox-gl-js/v3.9.2/mapbox-gl.css",
  });
  const div = createElement("div", {
    style: "height: 100%; width: 100%;",
    id: `mapbox-container-${Math.random().toString(36).substr(2, 9)}`,
  });

  // Check for layers defined in a script slot
  const layersScript = el.querySelector('script[slot="layers"]');
  if (layersScript && layersScript.textContent) {
    try {
      const layersData = JSON.parse(layersScript.textContent);
      el.layers = layersData;
    } catch (error) {
      console.error("Failed to parse layers JSON:", error);
    }
  }

  return {
    renderRoot: {
      append: [cssLink, div],
    },
    containerElement: div,
  };
})
  .onPropChanged(["accessToken", "containerElement"], (el, previous) => {
    if (el.accessToken && el.containerElement) {
      // If accessToken changed, we need to recreate the map
      const accessTokenChanged =
        previous?.accessToken && previous.accessToken !== el.accessToken;

      if (!el.mapInstance || accessTokenChanged) {
        // Clean up existing map if access token changed
        if (accessTokenChanged && el.mapInstance) {
          el.mapInstance.remove();
        }

        // Clear the container to ensure it's empty
        el.containerElement.innerHTML = "";

        return {
          mapboxPromise: loadDependency<TMapboxgl>(
            "umd",
            "https://api.mapbox.com/mapbox-gl-js/v3.9.2/mapbox-gl.js",
            "mapboxgl",
          ),
        };
      }
    }
  })
  .onPromiseResolved("mapboxPromise", (el, result) => {
    const mapbox = result.mapboxPromise as unknown as TMapboxgl;
    if (mapbox) {
      mapbox.accessToken = el.accessToken;
      const mapInstance = new mapbox.Map({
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
        mapboxPromise: null,
        // TODO support dark mode
        mapInstance,
      };
    }
  })
  .onPropChanged("mapStyle", ({ mapInstance, mapStyle }) => {
    if (mapInstance && mapStyle) {
      queueTask(mapInstance, (m) => {
        try {
          m.setStyle(mapStyle);
        } catch (error) {
          console.warn("Failed to set map style:", error);
        }
      });
    }
  })
  .onPropSet("mapInstance", ({ mapInstance, loadedCallback, mapClickedCb }) => {
    mapInstance.on("load", () => loadedCallback());
    queueTask(mapInstance, (m) => m.on("click", mapClickedCb));
  })
  .onPropSet(
    "centerCoords",
    ({ centerCoords, activeCoords, camOffset, isMoved, mapInstance }) => {
      const coords = parseCoordsFromTokens(centerCoords, camOffset);
      if (coords && mapInstance) {
        queueTask(
          mapInstance,
          (m) => !isMoved && !activeCoords?.length && m.setCenter(coords),
        );
      }
    },
  )
  .onPropSet(
    "centerZoom",
    ({ centerZoom, activeZoom, isMoved, mapInstance }) => {
      if (mapInstance) {
        queueTask(
          mapInstance,
          (m) => !isMoved && !activeZoom && m.setZoom(centerZoom),
        );
      }
    },
  )
  .onPropSet(
    "centerPitch",
    ({ centerPitch, activePitch, isMoved, mapInstance }) => {
      if (mapInstance) {
        queueTask(
          mapInstance,
          (m) => !isMoved && !activePitch && m.setPitch(centerPitch),
        );
      }
    },
  )
  .onPropSet("centerBearing", (element) => {
    const { centerBearing, activeBearing, isMoved, mapInstance } = element;
    if (mapInstance) {
      queueTask(mapInstance, (m) => {
        if (!isMoved && !activeBearing) {
          m.flyTo({
            ...centerCameraOpts(element),
            ...animateCameraOpts(element),
            bearing: centerBearing,
          });
        }
      });
    }
  })
  .onEvent("mapbox-view-recenter", (element) => {
    if (element.isMoved && element.mapInstance) {
      queueTask(element.mapInstance, (m) => {
        m.flyTo({
          ...centerCameraOpts(element),
          ...animateCameraOpts(element),
        });
        return element.calcIsMoved(false);
        // eagerly presume map will go back to center
      });
    }
  })
  .onEvent("mapbox-view-reactive", (element) => {
    if (element.mapInstance) {
      queueTask(element.mapInstance, (m) => {
        m.flyTo({
          ...activeCameraOpts(element),
          ...animateCameraOpts(element),
        });
        // eagerly presume map is off center
        return element.calcIsMoved(true);
      });
    }
  })
  .onPropChanged(
    ["clickholdMs", "mapInstance"],
    ({
      clickholdMs,
      mapInstance,
      holdMousedownCb,
      holdMouseupCb,
      holdDragstartCb,
      holdDragendCb,
    }) => {
      if (mapInstance) {
        mapInstance.off("mousedown", holdMousedownCb);
        mapInstance.off("mouseup", holdMouseupCb);
        mapInstance.off("dragstart", holdDragstartCb);
        mapInstance.off("dragend", holdDragendCb);
        if (clickholdMs) {
          mapInstance.on("mousedown", holdMousedownCb);
          mapInstance.on("mouseup", holdMouseupCb);
          mapInstance.on("dragstart", holdDragstartCb);
          mapInstance.on("dragend", holdDragendCb);
        }
      }
    },
  )
  .onPropSet("droppedPin", (_, previous) => {
    previous.droppedPin?.remove();
  })
  .onPropChanged("activeZoom", (el) => {
    if (el.mapInstance) {
      queueTask(el.mapInstance, (m) => {
        m.flyTo({
          ...activeCameraOpts(el),
          ...animateCameraOpts(el),
        });
        // eagerly presume map is off center
        return el.calcIsMoved(true);
      });
    }
  })
  .onPropChanged("activeLayer", ({ mapInstance, activeLayer }) => {
    if (mapInstance && activeLayer) {
      queueTask(mapInstance, (m) => {
        try {
          // Check if layer exists
          if (!m.getLayer(activeLayer)) {
            console.warn(
              `Layer ${activeLayer} does not exist in the map style`,
            );
            return;
          }

          // Hide all other layers of the same type, show the active one
          const style = m.getStyle();
          const targetLayer = m.getLayer(activeLayer);

          if (targetLayer) {
            style.layers.forEach((layer) => {
              if (layer.type === targetLayer.type) {
                const shouldBeVisible = layer.id === activeLayer;
                m.setLayoutProperty(
                  layer.id,
                  "visibility",
                  shouldBeVisible ? "visible" : "none",
                );
              }
            });
          }
        } catch (error) {
          console.error(`Error setting active layer ${activeLayer}:`, error);
        }
      });
    }
  })
  .onPropChanged("visibleLayers", ({ mapInstance, visibleLayers }) => {
    if (mapInstance) {
      queueTask(mapInstance, (m) => {
        try {
          // Get all layers in the style
          const style = m.getStyle();
          if (style && style.layers) {
            style.layers.forEach((layer) => {
              // Check if this layer should be visible based on visibleLayers prop
              const shouldBeVisible = visibleLayers?.includes(layer.id);
              const currentVisibility =
                m.getLayoutProperty(layer.id, "visibility") || "visible";

              if (
                currentVisibility !== (shouldBeVisible ? "visible" : "none")
              ) {
                m.setLayoutProperty(
                  layer.id,
                  "visibility",
                  shouldBeVisible ? "visible" : "none",
                );
              }
            });
          }
        } catch (error) {
          console.error("Error updating visible layers:", error);
        }
      });
    }
  })
  .onEvent("mapbox-view-zoom-in", ({ activeZoom, centerZoom }) => ({
    activeZoom: (activeZoom ?? centerZoom ?? 1) + 1,
  }))
  .onEvent("mapbox-view-zoom-out", ({ activeZoom, centerZoom }) => ({
    activeZoom: (activeZoom ?? centerZoom ?? 1) - 1,
  }))
  .onPropChanged(
    ["layers", "mapInstance"],
    ({ layers, mapInstance, activeLayer }) => {
      if (mapInstance && layers) {
        // Remove existing layers
        const existingLayers = mapInstance.getStyle()?.layers || [];
        existingLayers.forEach((layer) => {
          if (layer.id.startsWith("custom-layer-")) {
            mapInstance.removeLayer(layer.id);
          }
        });

        // Add new layers
        Object.entries(layers).forEach(
          ([layerId, layerConfig]: [string, any]) => {
            const fullLayerId = `custom-layer-${layerId}`;

            // Add source if it doesn't exist
            if (!mapInstance.getSource(fullLayerId)) {
              mapInstance.addSource(fullLayerId, layerConfig.source);
            }

            // Add layer
            mapInstance.addLayer({
              id: fullLayerId,
              ...layerConfig.layer,
              source: fullLayerId,
              layout: {
                ...layerConfig.layer.layout,
                visibility: layerId === activeLayer ? "visible" : "none",
              },
            });
          },
        );
      }
    },
  )
  .onPropChanged("activeLayer", ({ mapInstance, layers, activeLayer }) => {
    if (mapInstance && layers) {
      // Update layer visibility
      Object.keys(layers).forEach((layerId) => {
        const fullLayerId = `custom-layer-${layerId}`;
        if (mapInstance.getLayer(fullLayerId)) {
          mapInstance.setLayoutProperty(
            fullLayerId,
            "visibility",
            layerId === activeLayer ? "visible" : "none",
          );
        }
      });
    }
  })
  .onPropSet("visibleLayers", ({ mapInstance, visibleLayers }) => {
    if (mapInstance) {
      queueTask(mapInstance, (m) => {
        // Get all layers in the style
        const style = m.getStyle();
        if (style && style.layers) {
          style.layers.forEach((layer) => {
            try {
              // Only modify layers that have a layout property and aren't required base layers
              if (layer.layout !== undefined) {
                const shouldBeVisible = visibleLayers?.includes(layer.id);
                const currentVisibility = m.getLayoutProperty(
                  layer.id,
                  "visibility",
                );
                if (
                  currentVisibility !== (shouldBeVisible ? "visible" : "none")
                ) {
                  m.setLayoutProperty(
                    layer.id,
                    "visibility",
                    shouldBeVisible ? "visible" : "none",
                  );
                }
              }
            } catch (error) {
              console.warn(
                `Could not set visibility for layer ${layer.id}:`,
                error,
              );
            }
          });
        }
      });
    }
  })
  .onEvent(
    "mapbox-view-toggle-layer",
    ({ mapInstance, visibleLayers, toggleLayerCb }, { detail }) => {
      if (detail?.layerId && mapInstance) {
        queueTask(mapInstance, (m) => {
          try {
            // Check if layer exists
            if (!m.getLayer(detail.layerId)) {
              console.warn(
                `Layer ${detail.layerId} does not exist in the map style`,
              );
              return;
            }

            const currentVisibility =
              m.getLayoutProperty(detail.layerId, "visibility") || "visible";
            const newVisibility =
              currentVisibility === "none" ? "visible" : "none";

            // Prevent hiding all raster layers (base layers)
            if (newVisibility === "none") {
              const style = m.getStyle();
              const rasterLayers = style.layers.filter(
                (layer) => layer.type === "raster",
              );
              const visibleRasterLayers = rasterLayers.filter(
                (layer) =>
                  (m.getLayoutProperty(layer.id, "visibility") || "visible") ===
                  "visible",
              );

              if (
                visibleRasterLayers.length <= 1 &&
                visibleRasterLayers[0]?.id === detail.layerId
              ) {
                console.warn(
                  `Cannot hide ${detail.layerId} - at least one base layer must remain visible`,
                );
                return;
              }
            }

            m.setLayoutProperty(detail.layerId, "visibility", newVisibility);

            // Update visibleLayers prop
            const currentVisible = visibleLayers || [];
            let newVisible;
            if (newVisibility === "visible") {
              newVisible = [...currentVisible, detail.layerId].filter(
                (id, index, arr) => arr.indexOf(id) === index,
              );
            } else {
              newVisible = currentVisible.filter((id) => id !== detail.layerId);
            }

            return {
              visibleLayers: newVisible,
            };
          } catch (error) {
            console.error(`Error toggling layer ${detail.layerId}:`, error);
          }
        });

        toggleLayerCb(detail.layerId, detail.visible !== false);
      }
    },
  )
  .onEvent(
    "mapbox-view-switch-layer",
    ({ mapInstance, visibleLayers, layerChangedCb }, { detail }) => {
      if (detail?.layerId && mapInstance) {
        queueTask(mapInstance, (m) => {
          try {
            // Check if layer exists
            if (!m.getLayer(detail.layerId)) {
              console.warn(
                `Layer ${detail.layerId} does not exist in the map style`,
              );
              return;
            }

            // Hide all other layers of the same type, show the selected one
            const style = m.getStyle();
            const targetLayer = m.getLayer(detail.layerId);

            if (targetLayer) {
              style.layers.forEach((layer) => {
                if (layer.type === targetLayer.type) {
                  const shouldBeVisible = layer.id === detail.layerId;
                  m.setLayoutProperty(
                    layer.id,
                    "visibility",
                    shouldBeVisible ? "visible" : "none",
                  );
                }
              });

              // Update visibleLayers prop to only include the active layer of this type
              const currentVisible = visibleLayers || [];
              const otherTypeLayers = currentVisible.filter((id) => {
                const layer = m.getLayer(id);
                return layer && layer.type !== targetLayer.type;
              });

              return {
                visibleLayers: [...otherTypeLayers, detail.layerId],
                activeLayer: detail.layerId,
              };
            }
          } catch (error) {
            console.error(`Error switching to layer ${detail.layerId}:`, error);
          }
        });

        layerChangedCb(detail.layerId);
      }
    },
  )
  .onEvent(
    "mapbox-view-show-layer",
    ({ mapInstance, visibleLayers }, { detail }) => {
      if (detail?.layerId && mapInstance) {
        queueTask(mapInstance, (m) => {
          try {
            // Check if layer exists
            if (!m.getLayer(detail.layerId)) {
              console.warn(
                `Layer ${detail.layerId} does not exist in the map style`,
              );
              return;
            }

            m.setLayoutProperty(detail.layerId, "visibility", "visible");

            // Update visibleLayers prop
            const currentVisible = visibleLayers || [];
            if (!currentVisible.includes(detail.layerId)) {
              return {
                visibleLayers: [...currentVisible, detail.layerId],
              };
            }
          } catch (error) {
            console.error(`Error showing layer ${detail.layerId}:`, error);
          }
        });
      }
    },
  )
  .onEvent(
    "mapbox-view-hide-layer",
    ({ mapInstance, visibleLayers }, { detail }) => {
      if (detail?.layerId && mapInstance) {
        queueTask(mapInstance, (m) => {
          try {
            // Check if layer exists
            if (!m.getLayer(detail.layerId)) {
              console.warn(
                `Layer ${detail.layerId} does not exist in the map style`,
              );
              return;
            }

            m.setLayoutProperty(detail.layerId, "visibility", "none");

            // Update visibleLayers prop
            const currentVisible = visibleLayers || [];
            return {
              visibleLayers: currentVisible.filter(
                (id) => id !== detail.layerId,
              ),
            };
          } catch (error) {
            console.error(`Error hiding layer ${detail.layerId}:`, error);
          }
        });
      }
    },
  )
  .onEvent("mapbox-view-list-layers", ({ mapInstance }) => {
    if (mapInstance) {
      queueTask(mapInstance, (m) => {
        const style = m.getStyle();
        if (style && style.layers) {
          // console.log(
          //   "Available layers:",
          //   style.layers.map((layer) => ({
          //     id: layer.id,
          //     type: layer.type,
          //     visibility:
          //       m.getLayoutProperty(layer.id, "visibility") || "visible",
          //   }))
          // );
        }
      });
    }
  })
  .onDisconnected(({ mapInstance, shadowRoot, isMoving }) => {
    if (isMoving) return;
    if (shadowRoot) {
      shadowRoot.innerHTML = "";
    }
    if (mapInstance) {
      mapInstance.remove();
    }
  });
