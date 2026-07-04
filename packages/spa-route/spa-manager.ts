import type { SpaRoute as TSpaRoute } from "./spa-route";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RoutableElement } from "@excom-dev/routable-element";
import { type UIKitRouteData, uikitRouter } from "@excom-dev/uikit-router";

type THTMLSpaRouteElement = typeof TSpaRoute.CustomElement;

const clamp = (value, min, max) => {
  return Math.min(Math.max(Math.round(value), min), max);
};

/**
 * Coordinator for a group of `<spa-route>` children. Listens for each
 * route's `spa-route-render` / `spa-route-unrender` events, batches the
 * resulting DOM updates into a single `document.startViewTransition()`
 * call (when supported and not opted out), and re-emits navigation
 * lifecycle events (`spa-manager-push`, `spa-manager-back`, etc.) so the
 * surrounding app can react.
 *
 * The manager also implements the touch-driven edge-swipe navigation used
 * for native-feeling back / forward gestures (see `overscroll-behavior-x`).
 *
 * @example
 * <spa-manager overscroll-behavior-x="navigate">
 *   <spa-route route-href="/"><template>Home</template></spa-route>
 *   <spa-route route-href="/about"><template>About</template></spa-route>
 * </spa-manager>
 *
 * @descendant spa-route - The routes this manager coordinates. Their render lifecycle is intercepted and batched into a single view transition per navigation.
 *
 * @fires spa-manager-will-transition - Cancelable. Dispatched once per navigation, just before the View Transition is started. `preventDefault()` to suppress the transition for this navigation.
 * @fires spa-manager-transition - Dispatched after `document.startViewTransition()` has been called. `event.detail.transition` is the `ViewTransition` returned by the API.
 * @fires spa-manager-rendered - Dispatched after the transition (or fallback synchronous render) has finished and routes are settled.
 * @fires spa-manager-error - Re-emitted when any child `spa-route` fires a `spa-route-error`. `event.detail` mirrors the source error.
 * @fires spa-manager-push - Dispatched on `pushState` navigations.
 * @fires spa-manager-replace - Dispatched on `replaceState` navigations.
 * @fires spa-manager-back - Dispatched on `back` navigations.
 * @fires spa-manager-forward - Dispatched on `forward` navigations.
 *
 * @listens spa-route-render - From child routes. Queues their render callback for the next batched transition.
 * @listens spa-route-unrender - From child routes. Queues their unrender callback (sequenced before renders so the outgoing route leaves before the incoming one mounts).
 * @listens spa-route-error - From child routes. Falls back to a non-transitioned update and re-emits as `spa-manager-error`.
 */
export const SpaManager = Nucleus.compose([
  RoutableElement,
  Nucleus({
    tag: "spa-manager",
    props: {
      /**
       * @option
       * When set, the very first activation of the manager (initial page
       * load) is animated with a View Transition. By default the first
       * render is committed synchronously to avoid an animation on cold
       * load.
       */
      transitionFirstRender: Boolean,
      /**
       * @option
       * When set, this manager opts out of View Transitions entirely.
       * Equivalent to setting `no-transition` on every child route.
       */
      noTransition: Boolean,
      /**
       * @option
       * Maximum time, in milliseconds, to wait for child render
       * promises (e.g. async template fetches) before forcibly
       * resolving the transition. Defaults to `2000`. Set higher if
       * you routinely render routes that fetch large remote templates.
       */
      renderTimeout: {
        type: Number,
        // timeout in case of unexpected, uncaught failure
        // set high to avoid hitting it for slow template loads
        defaultValue: () => 2000,
      },
      /**
       * @option
       * Controls the touch edge-swipe gesture on touch-capable devices.
       * - unset (default): no gesture handling.
       * - `"none"`: prevent default scroll/overscroll behavior on
       *   horizontal edge swipes, but do not navigate.
       * - `"navigate"`: same as `none`, plus calls `router.back()` /
       *   `router.forward()` when the gesture crosses the threshold.
       */
      overscrollBehaviorX: String,
      /**
       * @option
       * Pixel distance from each horizontal edge within which a touch
       * start qualifies as an edge swipe. Defaults to `40`.
       */
      overscrollXThreshold: {
        type: Number,
        defaultValue: () => 40,
      },
      /**
       * @option
       * Caps the number of router history states retained in memory
       * (scroll positions, transition types, etc). Forwards to
       * `uikitRouter.MAX_STATES`. Unset uses the router's default.
       */
      maxStates: Number,
      /**
       * @state
       * The last navigation direction observed (`push`, `replace`,
       * `back`, `forward`). Useful for picking transition styles in CSS.
       */
      lastMove: String,
      /**
       * @state
       * The URL string of the currently active route, mirrored from the
       * router. Updates on every navigation.
       */
      activeUrl: String,
      /**
       * @state
       * `true` while a View Transition is in flight for this manager.
       * Cleared once the transition's `finished` promise resolves.
       */
      isTransitioning: Boolean,
      /**
       * @state
       * `true` once the manager has committed at least one render.
       * Used internally to gate `transition-first-render`; also handy
       * for hiding loading shells on initial paint.
       */
      hasRendered: Boolean,
      data: Object as unknown as ConstructorType<UIKitRouteData>,
      router: Object as unknown as ConstructorType<typeof uikitRouter>,
      // private
      executingTransition: { type: Boolean, attr: false },
      renderTimeoutId: {
        type: Number as unknown as ConstructorType<
          ReturnType<typeof setTimeout>
        >,
        attr: false,
      },
      routeCallbacks: Array as typeof Array<() => void>,
      attemptTransitionDebounced: Function,
      swipeTracker: Object as unknown as ConstructorType<{
        identifier: number;
        startX: number;
        startY: number;
      }>,
      routeHref: {
        // overriding RoutableElement
        type: RegExp,
        attr: false,
      },
    },
  }),
])
  .defineMethods({
    pushRouteCallback: (element, e, routeCallbacks) => {
      e.stopPropagation();
      if (shouldTransition(element, e.target as THTMLSpaRouteElement)) {
        e.preventDefault();
        return [
          { routeCallbacks },
          // Only kick off a new transition when nothing is in flight
          !element.isTransitioning &&
            !element.routeCallbacks?.length && {
              emit: ["spa-manager-will-transition"],
            },
        ];
      } else {
        return { hasRendered: true };
      }
    },
    doCleanup: ({ routeCallbacks }) => {
      // If new callbacks arrived while transitioning, do another transition
      return routeCallbacks?.length
        ? { updateRoutes: [true] }
        : [
            {
              executingTransition: false,
            },
            {
              emit: ["spa-manager-rendered"],
            },
          ];
    },
    updateRoutes: (element, doTransition: boolean) => {
      // @ts-ignore TODO defineMethods
      const { doCleanup, data } = element;
      // Any callbacks that arrived while transitioning will be picked up by `doCleanup`
      const callbacks = element.routeCallbacks || [];
      element.routeCallbacks = [];
      const runUpdate = () => {
        const promises = callbacks
          .map((cb) => cb())
          .filter((p: any) => p instanceof Promise);
        return new Promise((resolve) => {
          if (!promises.length) {
            resolve(true);
          } else {
            Promise.all(promises).then(() => {
              resolve(true);
            });
            element.renderTimeoutId = setTimeout(() => {
              resolve(true);
            }, element.renderTimeout!);
          }
        });
      };
      // skip transition if browser has its own transition
      if (doTransition && !data?.event?.hasUAVisualTransition) {
        element.isTransitioning = true;
        const viewTransition = document.startViewTransition({
          update: runUpdate,
          types: [data?.move ? "route-" + data.move : undefined]
            .concat(
              data?.move === "back"
                ? data?.next?.ttypes || []
                : data?.active?.ttypes || []
            )
            .filter((type): type is string => type !== undefined),
        });
        viewTransition.finished.then(() => {
          doCleanup();
        });
        return {
          emit: [
            "spa-manager-transition",
            { detail: { transition: viewTransition } },
          ],
        };
      } else {
        runUpdate().then(() => {
          doCleanup();
        });
      }
    },
    routeChanged: ({ activeUrl }, routeData: UIKitRouteData) => ({
      ...(activeUrl && { lastMove: routeData.move }),
      activeUrl: routeData.active.url,
      data: routeData,
      ...(routeData.move && { emit: ["spa-manager-" + routeData.move] }),
    }),
    handleTouchStart: ({ overscrollXThreshold }, e: TouchEvent) => {
      if (e.touches.length === 1) {
        const touch = e.touches[0];
        if (
          touch.clientX < overscrollXThreshold ||
          touch.clientX > window.innerWidth - overscrollXThreshold
        ) {
          return {
            swipeTracker: {
              identifier: touch.identifier,
              startX: clamp(touch.clientX, 0, window.innerWidth),
              startY: clamp(touch.clientY, 0, window.innerHeight),
            },
          };
        }
      }
    },
    handleTouchMove: (
      { swipeTracker, overscrollBehaviorX, overscrollXThreshold, router },
      e: TouchEvent
    ) => {
      if (!swipeTracker) return null;
      const touch = Array.from(e.touches).find(
        ({ identifier }) => identifier === swipeTracker.identifier
      );
      if (!touch) return null;

      const diffX = touch.clientX - swipeTracker.startX;
      const diffY = touch.clientY - swipeTracker.startY;
      const Y_TOLERANCE = 0.4;
      const shouldPrevent =
        Math.abs(diffX) >= 2 &&
        Math.abs(diffX) >= Math.round(diffY * Y_TOLERANCE);
      const shouldNavigate =
        shouldPrevent && overscrollBehaviorX === "navigate";
      const draggedRight =
        // went right
        diffX > 0 &&
        // started before threshold
        swipeTracker.startX < overscrollXThreshold &&
        // ended after threshold
        touch.clientX > overscrollXThreshold;
      const draggedLeft =
        // dragged left
        diffX < 0 &&
        // started before threshold
        swipeTracker.startX > window.innerWidth - overscrollXThreshold &&
        // ended after threshold
        touch.clientX < window.innerWidth - overscrollXThreshold;

      if (shouldPrevent) {
        e.preventDefault();
      }
      if (shouldNavigate && (draggedRight || draggedLeft)) {
        const method = draggedRight
          ? "back"
          : draggedLeft
            ? "forward"
            : undefined;
        if (method) {
          router![method]();
          return { swipeTracker: null };
        }
      }
    },
    handleTouchEnd: () => {
      return {
        swipeTracker: null,
      };
    },
  })
  .onConstructed(() => ({
    router: uikitRouter,
    routeCallbacks: [],
  }))
  .onConnected(
    // runs RoutableElement logic
    ({ wasMounted }) => !wasMounted && { routeHref: new RegExp(".*") }
  )
  .onPropChanged(
    "overscrollBehaviorX",
    ({
      overscrollBehaviorX,
      handleTouchStart,
      handleTouchMove,
      handleTouchEnd,
    }) => {
      // do nothing if device is not touch
      if (!("ontouchstart" in window || navigator.maxTouchPoints > 0))
        return null;

      const shouldListen = ["none", "navigate"].includes(
        overscrollBehaviorX as string
      );
      const opts = { target: document, passive: false };
      return {
        toggleListeners: [
          ["touchstart", handleTouchStart, shouldListen, opts],
          ["touchmove", handleTouchMove, shouldListen, opts],
          ["touchend", handleTouchEnd, shouldListen, opts],
          ["touchcancel", handleTouchEnd, shouldListen, opts],
        ],
      };
    }
  )
  .onPropChanged("maxStates", ({ maxStates, router }) => {
    router!.MAX_STATES = maxStates ?? router!.DEFAULT_MAX_STATES;
  })
  .onPropSet("executingTransition", () => ({
    updateRoutes: [true],
  }))
  .onPropUnset("executingTransition", ({ renderTimeoutId }) => {
    if (renderTimeoutId) {
      clearTimeout(renderTimeoutId);
    }
    return {
      renderTimeoutId: null,
      routeCallbacks: [],
      isTransitioning: false,
    };
  })
  .onEvent("spa-route-render", (element, e) => ({
    // push render last, so it runs after the unrender callbacks
    pushRouteCallback: [e, [...(element.routeCallbacks || []), e.detail]],
  }))
  .onEvent("spa-route-unrender", (element, e) => ({
    // push unrender first, so it runs before the render callbacks
    pushRouteCallback: [e, [e.detail, ...(element.routeCallbacks || [])]],
  }))
  .onEventDefault("spa-manager-will-transition", () => ({
    hasRendered: true,
    executingTransition: true,
  }))
  .onEvent("spa-route-error", (_, e) => {
    e.stopPropagation();
    return {
      updateRoutes: [false],
      emit: ["spa-manager-error", { detail: e.detail }],
    };
  });
const prefersReducedMotion =
  // @ts-ignore make ts unhappy, but this supports legacy browsers
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`) === true ||
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches === true;

function shouldTransition(
  // typeof SpaManager.CustomElement
  manager: any,
  route: THTMLSpaRouteElement
): boolean {
  return (
    !!document.startViewTransition &&
    !prefersReducedMotion &&
    !manager.noTransition &&
    !route.noTransition &&
    (manager.transitionFirstRender || manager.hasRendered)
  );
}
