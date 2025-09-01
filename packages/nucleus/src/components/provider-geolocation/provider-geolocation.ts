import { ConstructorType, Nucleus } from "../../nucleus";

type GeoResult =
  | GeolocationPosition
  | { coords: { longitude: number; latitude: number } };

let promise: Promise<GeoResult>;

function makeRequest({
  refresh,
  mockCoords,
}: {
  refresh?: boolean;
  mockCoords?: string[] | null;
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
          navigator.geolocation.getCurrentPosition((location) => {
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
                altitude,
                accuracy,
                altitudeAccuracy,
                heading,
                speed,
                timestamp: location.timestamp,
              },
            });
          });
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
    // state
    isRequesting: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
    data: Object as unknown as ConstructorType<GeoResult>,
    // private
    geoPromise: Promise as ConstructorType<Promise<GeoResult>>,
  },
})
  .onConnected(({ isPaused, mockCoords, isMoving }) => {
    if (!isPaused && !isMoving) {
      return {
        geoPromise: makeRequest({ mockCoords }),
        isRequesting: true,
      };
    }
  })
  .onPropUnset("isPaused", ({ mockCoords }) => ({
    geoPromise: makeRequest({ mockCoords }),
    isRequesting: true,
  }))
  .onEvent("provider-geolocation-request", ({ mockCoords }) => ({
    geoPromise: makeRequest({
      refresh: true,
      mockCoords,
    }),
    isRequesting: true,
  }))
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
