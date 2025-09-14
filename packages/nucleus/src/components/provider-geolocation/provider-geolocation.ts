import { ConstructorType, Nucleus } from "../../nucleus";

type GeoResult =
  | GeolocationPosition
  | {
      coords: {
        longitude: number;
        latitude: number;
        altitude?: number;
        accuracy?: number;
        altitudeAccuracy?: number;
        heading?: number;
        speed?: number;
        timestamp?: number;
      };
    };

let promise: Promise<GeoResult>;
let existingWatchId: number | void;
let activeComponent: HTMLProviderGeolocationElement | null = null;

function makeRequest({
  refresh,
  mockCoords,
  highAccuracy,
  timeout,
  maximumAge,
  watchPosition,
  component,
}: {
  refresh?: boolean;
  mockCoords?: string[] | null;
  highAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number | null;
  watchPosition?: boolean;
  component?: HTMLProviderGeolocationElement;
} = {}): Promise<GeoResult> {
  if (!promise || refresh) {
    if (component) {
      activeComponent = component;
    }
    
    promise = new Promise((resolve, reject) => {
      try {
        if (mockCoords?.length === 2) {
          resolve({
            coords: {
              longitude: Number(mockCoords[0]),
              latitude: Number(mockCoords[1]),
            },
          });
        } else {
          if (typeof existingWatchId === "number") {
            navigator.geolocation.clearWatch(existingWatchId);
            existingWatchId = undefined;
          }
          
          let hasResolved = false;
          
          const successCallback = (location: GeolocationPosition) => {
            // Flatten the coordinates object
            const {
              latitude,
              longitude,
              altitude,
              accuracy,
              altitudeAccuracy,
              heading,
              speed,
            } = location.coords;
            const result = {
              coords: {
                latitude,
                longitude,
                altitude: altitude ?? undefined,
                accuracy: accuracy ?? undefined,
                altitudeAccuracy: altitudeAccuracy ?? undefined,
                heading: heading ?? undefined,
                speed: speed ?? undefined,
                timestamp: location.timestamp,
              },
            };
            
            if (!hasResolved) {
              // Resolve the promise for the first position
              hasResolved = true;
              resolve(result);
            } else if (watchPosition && activeComponent) {
              // For subsequent updates, directly update the component's data
              Object.assign(activeComponent, {
                data: result,
                isSuccess: true,
                isError: false,
              });
              
              // Emit success event for continuous updates
              (activeComponent as any).dispatchEvent(new CustomEvent('provider-geolocation-success', {
                detail: result,
                bubbles: true
              }));
            }
          };
          
          existingWatchId = navigator.geolocation[
            watchPosition ? "watchPosition" : "getCurrentPosition"
          ](
            successCallback,
            (error) => {
              reject(error);
            },
            {
              maximumAge: watchPosition ? 0 : maximumAge ?? 60000,
              timeout,
              enableHighAccuracy: highAccuracy ?? false,
            }
          );
        }
      } catch (e) {
        reject(e);
      }
    });
  }
  return promise;
}

export const ProviderGeolocation = Nucleus({
  tag: "provider-geolocation",
  props: {
    // options
    isPaused: Boolean,
    mockCoords: DOMTokenList,
    highAccuracy: Boolean,
    timeout: {
      type: Number,
      defaultValue: () => Infinity,
    },
    maximumAge: Number,
    watchPosition: Boolean,
    // state
    isRequesting: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
    data: Object as unknown as ConstructorType<GeoResult>,
    // private
    geoPromise: Promise as ConstructorType<Promise<GeoResult>>,
  },
})
  .onConnected(
    (element) => {
      const { isPaused, mockCoords, isMoving, highAccuracy, timeout, maximumAge, watchPosition } = element;
      if (!isPaused && !isMoving) {
        return {
          geoPromise: makeRequest({
            mockCoords,
            highAccuracy,
            timeout,
            maximumAge,
            watchPosition,
            component: element,
          }),
          isRequesting: true,
        };
      }
    }
  )
  .onPropUnset(
    "isPaused",
    (element) => {
      const { mockCoords, highAccuracy, timeout, maximumAge, watchPosition } = element;
      return {
        geoPromise: makeRequest({
          mockCoords,
          highAccuracy,
          timeout,
          maximumAge,
          watchPosition,
          component: element,
        }),
        isRequesting: true,
      };
    }
  )
  .onEvent(
    "provider-geolocation-request",
    (element) => {
      const { mockCoords, highAccuracy, timeout, maximumAge, watchPosition } = element;
      return {
        geoPromise: makeRequest({
          refresh: true,
          mockCoords,
          highAccuracy,
          timeout,
          maximumAge,
          watchPosition,
          component: element,
        }),
        isRequesting: true,
      };
    }
  )
  .onPromiseResolved("geoPromise", (_, result) => {
    return {
      emit: [
        "provider-geolocation-success",
        {
          detail: result.geoPromise,
        },
      ],
    };
  })
  .onPromiseRejected("geoPromise", (_, result) => {
    return {
      emit: [
        "provider-geolocation-error",
        {
          detail: result.geoPromise,
        },
      ],
    };
  })
  .onEventDefault("provider-geolocation-success", (_, { detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: true,
    isError: false,
  }))
  .onEventDefault("provider-geolocation-error", (_, { detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: false,
    isError: true,
  }))
  .onDisconnected((element) => {
    // Clean up active component reference and watch
    if (activeComponent === element) {
      activeComponent = null;
    }
    if (typeof existingWatchId === "number") {
      navigator.geolocation.clearWatch(existingWatchId);
      existingWatchId = undefined;
    }
  });
