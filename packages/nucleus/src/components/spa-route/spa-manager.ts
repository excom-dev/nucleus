import { Nucleus, ConstructorType } from "../../nucleus";
import { debounce } from "throttle-debounce";
import { router, RouteData } from "./router";

const MATCH_ALL = new RegExp(".*");

export const SpaManager = Nucleus({
  tag: "spa-manager",
  props: {
    // options
    transitionFirstRender: Boolean,
    noTransition: Boolean,
    transitionTimeout: {
      type: Number,
      // timeout in case of unexpected, uncaught failure
      // set high to avoid hitting it for slow template loads
      defaultValue: () => 3000,
    },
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
      type: Number as unknown as ConstructorType<ReturnType<typeof setTimeout>>,
      attr: false,
    },
    routeCallbacks: Array as typeof Array<() => void>,
    attemptTransitionDebounced: Function,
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
        routeCallbacks: [],
        transitioningElements: new Set() as Set<Node>,
        executingTransition: false,
      };
    },
    runCallbacks: (element, doTransition: boolean) => {
      const { routeCallbacks, doCleanup, data } = element;
      const cbs = () => routeCallbacks!.forEach((cb) => cb());
      if (doTransition) {
        element.isTransitioning = true;
        const viewTransition = document.startViewTransition({
          update: () => {
            cbs();
            doCleanup();
            // return new Promise((resolve) => {
            //   setTimeout(() => {
            //     resolve(true);
            //   }, 17);
            // });
          },
          types: [data?.move],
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
        cbs();
        doCleanup();
      }
    },
    routeChanged: ({ activeUrl }, routeData: RouteData) => ({
      ...(activeUrl && { lastMove: routeData.move }),
      activeUrl: routeData.active.url,
      data: routeData,
      ...(routeData.move && { emit: ["spa-manager-" + routeData.move] }),
    }),
  })
  .onConstructed(({ attemptTransition }) => ({
    router,
    transitioningElements: new Set(),
    routeCallbacks: [],
    attemptTransitionDebounced: debounce(
      // debounced to allow all routes to finish emitting events
      1,
      () => attemptTransition()
    ),
  }))
  .onConnected(({ routeChanged, isMoving }) => {
    if (isMoving) return;
    router.on(MATCH_ALL, routeChanged!, {});
  })
  .onDisconnected(({ routeChanged, isMoving }) => {
    if (isMoving) return;
    router.off(MATCH_ALL, routeChanged!);
  })
  .onPropSet("executingTransition", ({ transitionTimeout, runCallbacks }) => ({
    transitionTimeoutId: setTimeout(() => {
      runCallbacks(false);
      // TODO need to infer types from defaultValue
      // this should not be null if defaultValue is set to number
    }, transitionTimeout!),
  }))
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
    "spa-route-make-update",
    (
      { transitioningElements, routeCallbacks, attemptTransitionDebounced },
      e
    ) => {
      e.stopPropagation();
      if (transitioningElements?.has(e.target as Node)) {
        e.preventDefault();
        transitioningElements?.delete(e.target as Node);
        routeCallbacks?.push(e.detail);
        attemptTransitionDebounced?.();
      }
    }
  )
  .onEventDefault("spa-manager-will-transition", () => ({
    runCallbacks: [true],
  }));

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
