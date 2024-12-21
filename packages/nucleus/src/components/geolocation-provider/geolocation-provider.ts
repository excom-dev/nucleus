import { Nucleus } from "../../nucleus";

let promise;

function makeRequest(refresh: boolean = false) {
  if (!promise || refresh) {
    promise = new Promise((resolve, reject) => {
      try {
        navigator.geolocation.getCurrentPosition((location) => {
          resolve(location);
        });
      } catch (e) {
        reject(e);
      }
    });
  }
  return promise;
}

export const GeolocationProvider = Nucleus({
  tag: "geolocation-provider",
  props: {
    isPaused: "boolean",
    geoPromise: "object",
    data: "object",
    isRequesting: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
  },
})
  .onConnected(({ isPaused }) => {
    if (!isPaused) {
      return {
        geoPromise: makeRequest(),
        isRequesting: true,
      };
    }
  })
  .onPropUnset("isPaused", () => ({
    geoPromise: makeRequest(),
    isRequesting: true,
  }))
  .onEvent("geolocation-provider-request", () => ({
    geoPromise: makeRequest(true),
    isRequesting: true,
  }))
  .onPropSet("geoPromise", async ({ geoPromise }) => {
    try {
      const geoData = await geoPromise;
      return {
        data: geoData,
        isRequesting: false,
        isSuccess: true,
        isError: false,
      };
    } catch (error) {
      return {
        data: error,
        isRequesting: false,
        isSuccess: false,
        isError: true,
      };
    }
  });
