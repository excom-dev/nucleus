import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

export const ProviderOrientation = Nucleus({
  tag: "provider-orientation",
  props: {
    // options
    isPaused: Boolean,
    compassThrottleMs: {
      type: Number,
      defaultValue: () => 100,
    },
    // state
    isRequesting: Boolean,
    isSuccess: Boolean,
    isError: Boolean,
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
