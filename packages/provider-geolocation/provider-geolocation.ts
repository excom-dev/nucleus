import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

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

export const ProviderGeolocation = Nucleus({
  tag: "provider-geolocation",
  props: {
    // options
    isPaused: Boolean,
    mockCoords: DOMTokenList,
    highAccuracy: Boolean,
    geoTimeout: {
      type: Number,
      defaultValue: () => Infinity,
    },
    maximumAge: Number,
    watchPosition: Boolean,
    // state
    isRequesting: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
    data: Object as unknown as ConstructorType<
      GeoResult | GeolocationPositionError | Error
    >,
    // private
    existingWatchId: {
      type: Number,
      attr: false,
    },
  },
})
  .defineMethods({
    handlePosition: (_, location: GeolocationPosition) => ({
      // Emit success event for continuous updates
      emit: [
        "provider-geolocation-success",
        {
          detail: {
            coords: {
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              altitude: location.coords.altitude ?? undefined,
              accuracy: location.coords.accuracy ?? undefined,
              altitudeAccuracy: location.coords.altitudeAccuracy ?? undefined,
              heading: location.coords.heading ?? undefined,
              speed: location.coords.speed ?? undefined,
              timestamp: location.timestamp,
            },
          },
        },
      ],
    }),
    handleError: (_, error: GeolocationPositionError) => ({
      emit: ["provider-geolocation-error", { detail: error }],
    }),
    makeRequest: ({
      mockCoords,
      highAccuracy,
      geoTimeout,
      maximumAge,
      watchPosition,
      // @ts-ignore TODO defineMethods types
      handlePosition,
      // @ts-ignore TODO defineMethods types
      handleError,
    }) => {
      let newWatchId: number | void | null = null;
      try {
        if (mockCoords?.length === 2) {
          setTimeout(() => {
            handlePosition({
              coords: {
                longitude: Number(mockCoords[0]),
                latitude: Number(mockCoords[1]),
              },
            });
          }, 0);
        } else {
          newWatchId = navigator.geolocation[
            watchPosition ? "watchPosition" : "getCurrentPosition"
          ](handlePosition, handleError, {
            maximumAge: watchPosition ? 0 : maximumAge ?? 60000,
            timeout: geoTimeout,
            enableHighAccuracy: highAccuracy ?? false,
          });
        }
      } catch (e) {
        handleError(e);
      }
      return {
        existingWatchId: newWatchId ?? null,
        isRequesting: true,
      };
    },
  })
  .onConnected(
    ({ isPaused }) =>
      !isPaused && {
        makeRequest: [],
      }
  )
  .onPropUnset("isPaused", () => ({
    makeRequest: [],
  }))
  .onPropChanged("existingWatchId", (_, previous) => {
    if (typeof previous.existingWatchId === "number") {
      navigator.geolocation.clearWatch(previous.existingWatchId);
    }
  })
  .onEvent("provider-geolocation-request", () => ({ makeRequest: [] }))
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
  .onDisconnected(() => {
    return {
      existingWatchId: null,
    };
  });
