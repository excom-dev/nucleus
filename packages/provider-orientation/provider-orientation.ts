import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

/**
 * Wraps the device orientation / compass APIs — request a heading and
 * read updates from attributes/state, no app JS required. Requests on
 * connect unless `is-paused`, same as the other `provider-*` elements —
 * but on iOS that request must happen synchronously inside a user
 * gesture (`DeviceOrientationEvent.requestPermission()`), so a
 * connect-time request will silently fail there. **Set `is-paused` and
 * trigger via `provider-orientation-request` from a click handler
 * instead** unless you know your app only targets Android/desktop.
 *
 * Bearing (`data.bearing`) is normalized to degrees clockwise from
 * magnetic north (`0`–`360`) across both the iOS
 * (`webkitCompassHeading`) and Android/absolute (`alpha`) code paths, so
 * consumers don't need to branch on platform.
 *
 * @fires provider-orientation-success - Dispatched on every compass
 *   update (throttled by `compass-throttle-ms`). `event.detail` is
 *   `{ bearing, alpha }` — `bearing` is normalized 0-360°, `alpha` is
 *   the raw `DeviceOrientationEvent.alpha` where available.
 * @fires provider-orientation-error - Dispatched when the permission
 *   request is denied, or fails for any other reason. `event.detail` is
 *   the error (a string message or thrown error).
 * @listens provider-orientation-request - Dispatch this event at the
 *   element, from inside a click handler, to request permission (iOS)
 *   and start listening for orientation updates.
 * @default-action provider-orientation-success - Stores `{ bearing,
 *   alpha }` in `data` and sets `is-success` (clearing `is-requesting` /
 *   `is-error`).
 * @default-action provider-orientation-error - Stores the error in
 *   `data` and sets `is-error` (clearing `is-requesting` /
 *   `is-success`).
 */
export const ProviderOrientation = Nucleus({
  tag: "provider-orientation",
  props: {
    // options
    /**
     * @option
     * Skip requesting on connect. On iOS this is effectively required
     * (a connect-time request happens outside a user gesture and will
     * be denied) — pair with `provider-orientation-request` from a
     * click handler instead (see class docs).
     */
    isPaused: Boolean,
    /**
     * @option
     * Minimum ms between `provider-orientation-success` updates.
     * Android can fire `deviceorientationabsolute` at 60-200 Hz;
     * without throttling that floods listeners and CSS/Quark bindings.
     * @default 100
     */
    compassThrottleMs: {
      type: Number,
      defaultValue: () => 100,
    },
    // state
    /**
     * @state
     * iOS only: the permission request is pending (between
     * `provider-orientation-request` and the user's response).
     */
    isRequesting: Boolean,
    /**
     * @state
     * Listening for orientation updates (permission granted where
     * required). Stays set across updates.
     */
    isSuccess: Boolean,
    /**
     * @state
     * The permission request was denied, or listening failed to start.
     */
    isError: Boolean,
    /**
     * @state
     * Latest reading: `{ bearing, alpha }` on success, or the error on
     * failure.
     */
    data: Object as unknown as ConstructorType<any>,
    // private
    permissionPromise: Promise as unknown as ConstructorType<
      Promise<PermissionStatus>
    >,
    lastCompassUpdate: {
      type: Number,
      defaultValue: () => 0,
    },
  },
})
  .defineMethods({
    handleSuccess: (_, { bearing, alpha }) => ({
      // Emit success event for continuous updates
      emit: ["provider-orientation-success", { detail: { bearing, alpha } }],
    }),
    handleError: (_, error) => ({
      emit: ["provider-orientation-error", { detail: error }],
    }),
    // @ts-ignore TODO fix defineMethods sibling references
    makeRequest: ({ compassHandler }) => {
      const DOE =
        typeof DeviceOrientationEvent !== "undefined"
          ? (DeviceOrientationEvent as any)
          : null;
      if (DOE && typeof DOE.requestPermission === "function") {
        // iOS: must request permission (async) from a user gesture context
        return {
          permissionPromise: DOE.requestPermission(),
          isRequesting: true,
        };
      }
      // Android / desktop: no permission needed here.
      // Add listener synchronously so it stays within the user gesture
      // context — some Android browser/PWA combos silently block
      // deviceorientation listeners registered outside a user gesture.
      if ("ondeviceorientationabsolute" in window) {
        window.addEventListener(
          "deviceorientationabsolute" as any,
          compassHandler,
          true
        );
      } else {
        (window as any).addEventListener(
          "deviceorientation",
          compassHandler,
          true
        );
      }
      return {
        isRequesting: false,
        isSuccess: true,
        isError: false,
      };
    },
    compassHandler: ({ compassThrottleMs, lastCompassUpdate }, e: any) => {
      // Throttle: Android fires deviceorientationabsolute at 60-200 Hz
      const now = Date.now();
      if (now - lastCompassUpdate < compassThrottleMs) return;

      let bearing: number | null = null;

      // iOS provides webkitCompassHeading (degrees from magnetic north, 0-360)
      if (typeof e.webkitCompassHeading === "number") {
        bearing = e.webkitCompassHeading;
      } else if (typeof e.alpha === "number" && e.absolute) {
        // Android / absolute orientation: alpha is degrees from north
        bearing = (360 - e.alpha) % 360;
      }

      if (bearing !== null) {
        return {
          lastCompassUpdate: now,
          handleSuccess: [{ bearing, alpha: e.alpha ?? undefined }],
        };
      }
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
  .onPromiseResolved("permissionPromise", ({ compassHandler }, result) => {
    // @ts-ignore TODO fix onPromiseResolved types
    if (result?.permissionPromise === "granted") {
      if ("ondeviceorientationabsolute" in window) {
        window.addEventListener(
          "deviceorientationabsolute" as any,
          compassHandler,
          true
        );
      } else {
        (window as any).addEventListener(
          "deviceorientation",
          compassHandler,
          true
        );
      }
    } else {
      return { handleError: ["Device orientation permission denied"] };
    }
  })
  .onPromiseRejected("permissionPromise", (_, err) => ({
    handleError: [err],
  }))
  .onEvent("provider-orientation-request", () => ({ makeRequest: [] }))
  .onEventDefault("provider-orientation-success", (_, { detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: true,
    isError: false,
  }))
  .onEventDefault("provider-orientation-error", (_, { detail }) => ({
    data: detail,
    isRequesting: false,
    isSuccess: false,
    isError: true,
  }))
  .onDisconnected(({ isMoving, compassHandler }) => {
    if (isMoving) return;
    if ("ondeviceorientationabsolute" in window) {
      window.removeEventListener(
        "deviceorientationabsolute" as any,
        compassHandler,
        true
      );
    } else {
      (window as any).removeEventListener(
        "deviceorientation",
        compassHandler,
        true
      );
    }
  });
