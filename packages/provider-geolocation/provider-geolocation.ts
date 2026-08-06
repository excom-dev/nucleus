import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

type GeoSuccess = {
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

/**
 * Wraps the Geolocation API as a declarative element — request the
 * user's position (once or continuously) and read the result from
 * attributes/state.
 *
 * @fires provider-geolocation-success - Dispatched on every successful
 *   position read (including each update while `watch-position` is
 *   set). `event.detail` is `{ coords: { latitude, longitude, altitude,
 *   accuracy, altitudeAccuracy, heading, speed, timestamp } }`.
 * @fires provider-geolocation-error - Dispatched when the request fails
 *   (permission denied, timeout, position unavailable, or a thrown
 *   error). `event.detail` is the `GeolocationPositionError` (or thrown
 *   error).
 * @listens provider-geolocation-request - Dispatch this event at the
 *   element to (re)request the position on demand — the standard way to
 *   trigger a request from a button click while `is-paused` is set, or
 *   to force a fresh read at any time.
 * @default-action provider-geolocation-success - Stores the result in
 *   `data` and sets `is-success` (clearing `is-requesting` /
 *   `is-error`).
 * @default-action provider-geolocation-error - Stores the error in
 *   `data` and sets `is-error` (clearing `is-requesting` /
 *   `is-success`).
 */
export const ProviderGeolocation = Nucleus({
  tag: "provider-geolocation",
  props: {
    // options
    /**
     * @option
     * Skip making a request on connect. `provider-geolocation-request`
     * still works while paused.
     */
    isPaused: Boolean,
    /**
     * @option
     * Request the most accurate position available (more battery /
     * time cost).
     */
    highAccuracy: Boolean,
    /**
     * @option
     * Give up and fire `provider-geolocation-error` after this many ms.
     * @default Infinity
     */
    geoTimeout: {
      type: Number,
      defaultValue: () => Infinity,
    },
    /**
     * @option
     * Accept a cached position up to this many ms old instead of
     * requesting a fresh one. Ignored when `watch-position` is set
     * (always `0`, i.e. no caching).
     */
    maximumAge: Number,
    /**
     * @option
     * Keep requesting — `provider-geolocation-success` fires on every
     * position update instead of once. Uses
     * `navigator.geolocation.watchPosition` under the hood.
     */
    watchPosition: Boolean,
    // state
    /**
     * @state
     * A position request is currently pending.
     */
    isRequesting: Boolean,
    /**
     * @state
     * The most recent request resolved successfully. With
     * `watch-position`, stays set across updates.
     */
    isSuccess: Boolean,
    /**
     * @state
     * The most recent request failed. Fires with the `error` event.
     */
    isError: Boolean,
    /**
     * @state
     * Latest result: the coords object on success, or the
     * `GeolocationPositionError` (or thrown error) on failure.
     */
    data: Object as unknown as ConstructorType<
      GeoSuccess | GeolocationPositionError | Error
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
      highAccuracy,
      geoTimeout,
      maximumAge,
      watchPosition,
      // @ts-ignore TODO defineMethods
      handlePosition,
      // @ts-ignore TODO defineMethods
      handleError,
    }) => {
      let newWatchId: number | void | null = null;
      try {
        newWatchId = navigator.geolocation[
          watchPosition ? "watchPosition" : "getCurrentPosition"
        ](handlePosition, handleError, {
          maximumAge: watchPosition ? 0 : (maximumAge ?? 60000),
          timeout: geoTimeout,
          enableHighAccuracy: highAccuracy ?? false,
        });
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
