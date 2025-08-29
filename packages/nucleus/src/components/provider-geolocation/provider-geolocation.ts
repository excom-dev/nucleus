import { Nucleus } from "../../nucleus";

let promise;

function makeRequest({
  refresh,
  mockCoords,
}: { refresh?: boolean; mockCoords?: string[] } = {}) {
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
            const { latitude, longitude, altitude, accuracy, altitudeAccuracy, heading, speed } = location.coords;
            resolve({
              coords: {
                latitude,
                longitude,
                altitude,
                accuracy,
                altitudeAccuracy,
                heading,
                speed,
                timestamp: location.timestamp
              }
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
    isPaused: "boolean",
    geoPromise: "object",
    data: "object",
    isRequesting: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
    mockCoords: "tokens",
  },
})
  .onConnected(({ isPaused, mockCoords }) => {
    if (!isPaused) {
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
  .onEvent("provider-geolocation-request", ({ currentTarget }) => ({
    geoPromise: makeRequest({
      refresh: true,
      mockCoords: currentTarget.mockCoords,
    }),
    isRequesting: true,
  }))
  .onPropSet("geoPromise", async ({ geoPromise }) => {
    try {
      const geoData = await geoPromise;
      return {
        emit: [
          "provider-geolocation-success",
          {
            detail: geoData,
          },
        ],
      };
    } catch (error) {
      return {
        emit: [
          "provider-geolocation-error",
          {
            detail: error,
          },
        ],
      };
    }
  })
  .onEventDefault("provider-geolocation-success", ({ detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: true,
    isError: false,
  }))
  .onEventDefault("provider-geolocation-error", ({ detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: false,
    isError: true,
  }));
