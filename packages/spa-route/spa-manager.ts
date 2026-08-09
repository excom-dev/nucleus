import type { SpaRoute as TSpaRoute } from "./spa-route";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RoutableElement } from "@excom-dev/routable-element";
import { type UIKitRouteData, uikitRouter } from "@excom-dev/uikit-router";

type THTMLSpaRouteElement = typeof TSpaRoute.CustomElement;

const clamp = (value, min, max) => {
  return Math.min(Math.max(Math.round(value), min), max);
};

/**
 * Coordinates sibling `<spa-route>` children: batches their render / unrender into one View Transition per navigation, re-emits nav lifecycle events, and optionally handles touch edge-swipe back / forward.
 *
 * @summary SPA shell — view transitions, swipe nav, route orchestration.
 *
 * @example
 * <spa-manager overscroll-behavior-x="navigate">
 *   <spa-route route-href="/"><template>Home</template></spa-route>
 *   <spa-route route-href="/about"><template>About</template></spa-route>
 * </spa-manager>
 *
 * @descendant spa-route - Routes this manager coordinates. Their render lifecycle is intercepted and batched into one view transition per navigation.
 *
 * @fires spa-manager-will-transition - Cancelable. Once per navigation, just before the View Transition starts. `preventDefault()` skips the transition for this navigation.
 * @fires spa-manager-transition - After `document.startViewTransition()` is called. `event.detail.transition` is the `ViewTransition` instance.
 * @fires spa-manager-rendered - After the transition (or synchronous fallback) finishes and routes are settled.
 * @fires spa-manager-error - Re-emitted when a child fires `spa-route-error`. `event.detail` mirrors the source error.
 * @fires spa-manager-push - On `pushState` navigations.
 * @fires spa-manager-replace - On `replaceState` navigations.
 * @fires spa-manager-back - On `back` navigations.
 * @fires spa-manager-forward - On `forward` navigations.
 *
 * @default-action spa-manager-will-transition - Starts the batched View Transition (or synchronous update when transitions are unavailable / opted out).
 *
 * @listens spa-route-render - Queues the child's render callback for the next batched transition.
 * @listens spa-route-unrender - Queues the child's unrender callback (runs before renders so the outgoing route leaves first).
 * @listens spa-route-reprovision - Queues a same-route param update (reuse) into the next batched transition.
 * @listens spa-route-error - Falls back to a non-transitioned update and re-emits as `spa-manager-error`.
 */
export const SpaManager = Nucleus.compose([
  RoutableElement,
  Nucleus({
    tag: "spa-manager",
    props: {
      /**
       * @option
       * Animate the very first activation (cold load) with a View Transition. Off by default so the initial paint is instant.
       */
      transitionFirstRender: Boolean,
      /**
       * @option
       * Delay (ms) before starting the batched View Transition. Gives late
       * sibling render/unrender events time to queue, or room for last-second
       * DOM work. Unset / `null` starts synchronously.
       */
      transitionDelay: Number,
      /**
       * @option
       * Disable View Transitions for every child route.
       */
      noTransition: Boolean,
      /**
       * @option
       * Max wait (ms) for child render promises before forcing the transition to resolve. Raise for slow remote templates.
       * @default 2000
       */
      renderTimeout: {
        type: Number,
        // timeout in case of unexpected, uncaught failure
        // set high to avoid hitting it for slow template loads
        defaultValue: () => 2000,
      },
      /**
       * @option
       * Touch edge-swipe on touch devices. `none` blocks horizontal overscroll; `navigate` also calls back / forward past the threshold.
       * @values none | navigate
       */
      overscrollBehaviorX: String,
      /**
       * @option
       * Edge inset (px) where a touch start counts as an edge swipe.
       * @default 40
       */
      overscrollXThreshold: {
        type: Number,
        defaultValue: () => 40,
      },
      /**
       * @option
       * Cap retained router history states (scroll positions, transition types, etc.).
       */
      maxStates: Number,
      /**
       * @state
       * Last navigation direction (`push` / `replace` / `back` / `forward`). Pick CSS transition styles from this.
       * @values push | replace | back | forward
       */
      lastMove: String,
      /**
       * @state
       * URL of the currently active route.
       */
      activeUrl: String,
      /**
       * @state
       * A View Transition is in flight.
       */
      isTransitioning: Boolean,
      /**
       * @state
       * At least one render has committed. Gates `transition-first-render`; useful for hiding loading shells.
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
      transitionDelayId: {
        type: Number as unknown as ConstructorType<
          ReturnType<typeof setTimeout>
        >,
        attr: false,
      },
      activeViewTransition: {
        type: Object as unknown as ConstructorType<ViewTransition | null>,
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
        // Rapid back/forward (or any nav) while a transition is in flight:
        // skip the current View Transition so `finished` resolves and
        // `doCleanup` can drain the newly queued callbacks immediately.
        if (element.isTransitioning) {
          element.activeViewTransition?.skipTransition?.();
        }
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
      return [
        { activeViewTransition: null },
        ...(routeCallbacks?.length
          ? [{ updateRoutes: [true] }]
          : [
              {
                executingTransition: false,
              },
              {
                emit: ["spa-manager-rendered"],
              },
            ]),
      ];
    },
    _updateRoutes: (element, doTransition: boolean) => {
      // @ts-ignore TODO defineMethods
      const { doCleanup, data, fireTransition } = element;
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
            // Aborted renders reject their ready promise; settle either way
            // so a skipped/canceled nav does not hang until renderTimeout.
            Promise.allSettled(promises).then(() => {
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
        fireTransition(viewTransition);
      } else {
        runUpdate().then(() => {
          doCleanup();
        });
      }
    },
    resetTransitionDelayId: ({ transitionDelayId }, clear: boolean) => {
      if (clear && transitionDelayId) {
        clearTimeout(transitionDelayId);
      }
      return { transitionDelayId: null };
    },
    updateRoutes: (
      // @ts-ignore TODO defineMethods
      { _updateRoutes, transitionDelay, resetTransitionDelayId },
      doTransition: boolean
    ) => {
      resetTransitionDelayId(true);
      const cb = () => {
        resetTransitionDelayId(false);
        _updateRoutes(doTransition);
      };
      if (transitionDelay == null) {
        cb();
      } else {
        return { transitionDelayId: setTimeout(cb, transitionDelay) };
      }
    },
    fireTransition: (_, viewTransition: ViewTransition) => ({
      activeViewTransition: viewTransition,
      emit: [
        "spa-manager-transition",
        { detail: { transition: viewTransition } },
      ],
    }),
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
  .onPropUnset(
    "executingTransition",
    ({ renderTimeoutId, resetTransitionDelayId, activeViewTransition }) => {
      if (renderTimeoutId) {
        clearTimeout(renderTimeoutId);
      }
      // @ts-ignore TODO fix `onPropUnset` typing for boolean props
      resetTransitionDelayId(true);
      // @ts-ignore TODO fix `onPropUnset` typing for boolean props
      activeViewTransition?.skipTransition?.();
      return {
        renderTimeoutId: null,
        activeViewTransition: null,
        routeCallbacks: [],
        isTransitioning: false,
      };
    }
  )
  .onEvent("spa-route-reprovision", (element, e) => ({
    // push reprovision last, but it doesn't really matter when it runs because it's just re-rendering itself
    pushRouteCallback: [e, [...(element.routeCallbacks || []), e.detail]],
  }))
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
