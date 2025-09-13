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

function makeRequest({
  refresh,
  mockCoords,
  highAccuracy,
  timeout,
  maximumAge,
  watchPosition,
}: {
  refresh?: boolean;
  mockCoords?: string[] | null;
  highAccuracy?: boolean;
  timeout?: number;
  maximumAge?: number | null;
  watchPosition?: boolean;
} = {}): Promise<GeoResult> {
  if (!promise || refresh) {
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
          existingWatchId = navigator.geolocation[
            watchPosition ? "watchPosition" : "getCurrentPosition"
          ](
            (location) => {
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
              resolve({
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
              });
            },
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
      defaultValue: () => 10000,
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
    ({
      isPaused,
      mockCoords,
      isMoving,
      highAccuracy,
      timeout,
      maximumAge,
      watchPosition,
    }) => {
      if (!isPaused && !isMoving) {
        return {
          geoPromise: makeRequest({
            mockCoords,
            highAccuracy,
            timeout,
            maximumAge,
            watchPosition,
          }),
          isRequesting: true,
        };
      }
    }
  )
  .onPropUnset(
    "isPaused",
    ({
      mockCoords,
      highAccuracy,
      timeout,
      maximumAge,
      watchPosition,
    }) => ({
      geoPromise: makeRequest({
        mockCoords,
        highAccuracy,
        timeout,
        maximumAge,
        watchPosition,
      }),
      isRequesting: true,
    })
  )
  .onEvent(
    "provider-geolocation-request",
    ({
      mockCoords,
      highAccuracy,
      timeout,
      maximumAge,
      watchPosition,
    }) => ({
      geoPromise: makeRequest({
        refresh: true,
        mockCoords,
        highAccuracy,
        timeout,
        maximumAge,
        watchPosition,
      }),
      isRequesting: true,
    })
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
  }));
