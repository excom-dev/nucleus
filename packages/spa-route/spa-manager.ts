import { Nucleus, ConstructorType } from "@excom-dev/nucleus";
import { uikitRouter, type UIKitRouteData } from "@excom-dev/uikit-router";
import { RoutableElement } from "@excom-dev/routable-element";
import type { SpaRoute as TSpaRoute } from "./spa-route";

type THTMLSpaRouteElement = InstanceType<typeof TSpaRoute.CustomElement>;

const clamp = (value, min, max) => {
  return Math.min(Math.max(Math.round(value), min), max);
};

export const SpaManager = Nucleus.compose([
  RoutableElement,
  Nucleus({
    tag: "spa-manager",
    props: {
      // options
      transitionFirstRender: Boolean,
      noTransition: Boolean,
      renderTimeout: {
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
  })
    .defineMethods({
      pushRouteCallback: (element, e, routeCallbacks) => {
        e.stopPropagation();
        if (shouldTransition(element, e.target as THTMLSpaRouteElement)) {
          e.preventDefault();
          return [
            { routeCallbacks },
            // if no existing callbacks, this is the first cb. fire event
            !element.routeCallbacks?.length && {
              emit: ["spa-manager-will-transition"],
            },
          ];
        } else {
          return { hasRendered: true };
        }
      },
      doCleanup: () => ({
        executingTransition: false,
      }),
      updateRoutes: (element, doTransition: boolean) => {
        // @ts-ignore
        const { routeCallbacks, doCleanup, data } = element;
        const runUpdate = () => {
          const promises = routeCallbacks!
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
                  : data?.active?.ttypes || [],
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
        e: TouchEvent,
      ) => {
        if (!swipeTracker) return null;
        const touch = Array.from(e.touches).find(
          ({ identifier }) => identifier === swipeTracker.identifier,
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
      ({ wasMounted }) => !wasMounted && { routeHref: new RegExp(".*") },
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
          overscrollBehaviorX as string,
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
      },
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
    }),
]);
const prefersReducedMotion =
  // @ts-ignore
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`) === true ||
  window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches === true;

function shouldTransition(
  // TODO how is this TS working? It's a "circular reference"...
  manager: typeof SpaManager.CustomElement,
  route: THTMLSpaRouteElement,
): boolean {
  return (
    !!document.startViewTransition &&
    !prefersReducedMotion &&
    !manager.noTransition &&
    !route.noTransition &&
    (manager.transitionFirstRender || manager.hasRendered)
  );
}
