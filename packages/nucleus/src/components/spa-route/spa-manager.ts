import { Nucleus, ConstructorType } from "../../nucleus";
import { debounce } from "throttle-debounce";
import { router, RouteData } from "../../common/router";
import { RouteElementBase } from "../../common/element-bases/route-element-base";

const clamp = (value, min, max) => {
  return Math.min(Math.max(Math.round(value), min), max);
};

export const SpaManager = Nucleus.compose([
  RouteElementBase,
  Nucleus({
    tag: "spa-manager",
    props: {
      // options
      transitionFirstRender: Boolean,
      noTransition: Boolean,
      transitionTimeout: {
        type: Number,
        // timeout in case of unexpected, uncaught failure
        // set high to avoid hitting it for slow template loads
        defaultValue: () => 2000,
      },
      overscrollBehaviorX: String,
      overscrollXThreshold: {
        type: Number,
        defaultValue: () => 40,
      },
      maxStates: Number,
      // state
      lastMove: String,
      activeUrl: String,
      isTransitioning: Boolean,
      hasRendered: Boolean,
      data: Object as unknown as ConstructorType<RouteData>,
      router: Object as unknown as ConstructorType<typeof router>,
      // private
      executingTransition: { type: Boolean, attr: false },
      transitioningElements: Set as ConstructorType<Set<Node>>,
      transitionTimeoutId: {
        type: Number as unknown as ConstructorType<
          ReturnType<typeof setTimeout>
        >,
        attr: false,
      },
      unrenderCallbacks: Array as typeof Array<() => void>,
      renderCallbacks: Array as typeof Array<() => void>,
      attemptTransitionDebounced: Function,
      swipeTracker: Object as unknown as ConstructorType<{
        identifier: number;
        startX: number;
        startY: number;
      }>,
      routeHref: {
        // overriding RouteElementBase
        type: RegExp,
        attr: false,
      },
    },
  })
    .defineMethods({
      attemptTransition: ({ transitioningElements }) => {
        if (transitioningElements?.size === 0) {
          return {
            emit: ["spa-manager-will-transition"],
          };
        }
      },
      doCleanup: () => {
        return {
          unrenderCallbacks: [],
          renderCallbacks: [],
          transitioningElements: new Set() as Set<Node>,
          executingTransition: false,
        };
      },
      runCallbacks: (element, doTransition: boolean) => {
        const { unrenderCallbacks, renderCallbacks, doCleanup, data } = element;
        const unrenderCbs = () => unrenderCallbacks!.forEach((cb) => cb());
        const renderCbs = () => renderCallbacks!.forEach((cb) => cb());
        // skip transition if browser has its own transition
        if (doTransition && !data?.event?.hasUAVisualTransition) {
          element.isTransitioning = true;
          const viewTransition = document.startViewTransition({
            update: () => {
              unrenderCbs();
              renderCbs();
              doCleanup();
              // return new Promise((resolve) => {
              //   setTimeout(() => {
              //     resolve(true);
              //   }, 17);
              // });
            },
            types: [data?.move ? "route-" + data.move : []].concat(
              data?.move === "back"
                ? data?.next?.ttypes || []
                : data?.active?.ttypes || []
            ),
          });
          viewTransition.finished.then(() => {
            element.isTransitioning = false;
          });
          return {
            emit: [
              "spa-manager-transition",
              { detail: { transition: viewTransition } },
            ],
          };
        } else {
          unrenderCbs();
          renderCbs();
          doCleanup();
        }
      },
      routeChanged: ({ activeUrl }, routeData: RouteData) => ({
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

        if (shouldPrevent) {
          e.preventDefault();
        }
        if (shouldNavigate) {
          router![
            diffX > 0 && touch.clientX > overscrollXThreshold
              ? "back"
              : diffX < 0 &&
                touch.clientX < window.innerWidth - overscrollXThreshold
              ? "forward"
              : "none"
          ]();
          return { swipeTracker: null };
        }
      },
      handleTouchEnd: () => {
        return {
          swipeTracker: null,
        };
      },
    })
    .onConstructed(({ attemptTransition }) => ({
      router,
      transitioningElements: new Set(),
      unrenderCallbacks: [],
      renderCallbacks: [],
      attemptTransitionDebounced: debounce(
        // debounced to allow all routes to finish emitting events
        1,
        () => attemptTransition()
      ),
    }))
    .onConnected(
      // runs RouteElementBase logic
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
    .onPropSet(
      "executingTransition",
      ({ transitionTimeout, runCallbacks }) => ({
        transitionTimeoutId: setTimeout(() => {
          runCallbacks(false);
          // TODO need to infer types from defaultValue
          // this should not be null if defaultValue is set to number
        }, transitionTimeout!),
      })
    )
    .onPropUnset("executingTransition", ({ transitionTimeoutId }) => {
      if (transitionTimeoutId) {
        clearTimeout(transitionTimeoutId);
      }
      return { transitionTimeoutId: null };
    })
    .onEvent("spa-route-will-update", (element, e) => {
      e.stopPropagation();
      const { transitioningElements, executingTransition } = element;
      if (shouldTransition(element, e.target as HTMLSpaRouteElement)) {
        e.preventDefault();
        transitioningElements?.add(e.target as Node);
        if (!executingTransition) {
          return { executingTransition: true, hasRendered: true };
        }
      } else {
        return { hasRendered: true };
      }
    })
    .onEvent("spa-route-error", (_, e) => {
      e.stopPropagation();
      e.preventDefault();
      return {
        runCallbacks: [false],
        emit: ["spa-manager-transition-error", { detail: e.detail }],
      };
    })
    .onEvent(
      "spa-route-start-unrender",
      (
        { transitioningElements, unrenderCallbacks, attemptTransitionDebounced },
        e
      ) => {
        e.stopPropagation();
        if (transitioningElements?.has(e.target as Node)) {
          e.preventDefault();
          transitioningElements?.delete(e.target as Node);
          unrenderCallbacks?.push(e.detail);
          attemptTransitionDebounced?.();
        }
      }
    )
    .onEvent(
      "spa-route-start-render",
      (
        { transitioningElements, renderCallbacks, attemptTransitionDebounced },
        e
      ) => {
        e.stopPropagation();
        if (transitioningElements?.has(e.target as Node)) {
          e.preventDefault();
          transitioningElements?.delete(e.target as Node);
          renderCallbacks?.push(e.detail);
          attemptTransitionDebounced?.();
        }
      }
    )
    .onEventDefault("spa-manager-will-transition", () => ({
      runCallbacks: [true],
    })),
]);
const prefersReducedMotion =
  // @ts-ignore
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`) === true ||
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches === true;

function shouldTransition(
  // TODO how is this TS working? It's a "circular reference"...
  manager: HTMLSpaManagerElement,
  route: HTMLSpaRouteElement
): boolean {
  return (
    !!document.startViewTransition &&
    !prefersReducedMotion &&
    !manager.noTransition &&
    !route.noTransition &&
    (manager.transitionFirstRender || manager.hasRendered)
  );
}
