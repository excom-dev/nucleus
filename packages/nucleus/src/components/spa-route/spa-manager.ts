import { Nucleus } from "../../nucleus";
import { debounce } from "throttle-debounce";
import { router } from "./router";

const MATCH_ALL = new RegExp(".*");

const CONFIG = {
  tag: "spa-manager",
  props: {
    data: "object",
    lastMove: "string",
    activeUrl: "string",
    transitioningElements: "object",
    isTransitioning: "boolean",
    hasRendered: "boolean",
    transitionFirstRender: "boolean",
    noTransition: "boolean",
    transitionTimeout: {
      type: "number",
      // timeout in case of unexpected, uncaught failure
      // set high to avoid hitting it for slow template loads
      defaultValue: 3000,
    },
    transitionTimeoutId: {
      type: "number",
      attr: false,
    },
    routeCallbacks: "array",
    attemptTransition: "effector",
    attemptTransitionDebounced: "effector",
    runCallbacks: "effector",
    router: "object",
    routeChanged: "effector",
  },
} as const;

export const SpaManager = Nucleus<
  {
    transitioningElements: Set<Node>;
  },
  typeof CONFIG
>(CONFIG)
  .onConstructed((element) => ({
    router,
    transitioningElements: new Set(),
    routeCallbacks: [],
    attemptTransition: () => {
      if (element.transitioningElements.size === 0) {
        return {
          emit: ["spa-manager-will-transition"],
        };
      }
    },
    attemptTransitionDebounced: debounce(
      // debounced to allow all routes to finish emitting events
      1,
      () => element.attemptTransition()
    ),
    runCallbacks: (doTransition: boolean) => {
      const { routeCallbacks } = element;
      const cbs = () => routeCallbacks!.forEach((cb) => cb());
      const cleanup = {
        routeCallbacks: [],
        transitioningElements: new Set() as Set<Node>,
        isTransitioning: false,
      };
      if (doTransition) {
        const viewTransition = document.startViewTransition(() => {
          return cbs();
        });
        return {
          ...cleanup,
          emit: [
            "spa-manager-transition",
            { detail: { transition: viewTransition } },
          ],
          broadcast: [
            "spa-manager-done",
            { detail: { transition: viewTransition } },
          ],
        };
      } else {
        cbs();
        return { ...cleanup, broadcast: ["spa-manager-done"] };
      }
    },
    routeChanged: ({ move, active }) => [
      element.activeUrl && { lastMove: move },
      { activeUrl: active.url },
      move && { emit: ["spa-manager-" + move] },
    ],
  }))
  .onConnected(({ routeChanged }) => {
    router.on(MATCH_ALL, routeChanged!, {});
  })
  .onDisconnected(({ routeChanged }) => {
    router.off(MATCH_ALL, routeChanged!);
  })
  .onPropSet("isTransitioning", ({ transitionTimeout, runCallbacks }) => ({
    transitionTimeoutId: setTimeout(() => {
      runCallbacks(false);
      // TODO need to infer types from defaultValue
      // this should not be null if defaultValue is set to number
    }, transitionTimeout!),
  }))
  .onPropUnset("isTransitioning", ({ transitionTimeoutId }) => {
    if (transitionTimeoutId) {
      clearTimeout(transitionTimeoutId);
    }
    return { transitionTimeoutId: null };
  })
  .onEvent("spa-route-will-update", (e) => {
    e.stopPropagation();
    const { transitioningElements, isTransitioning } =
      e.currentTarget as HTMLSpaManagerElement;
    if (shouldTransition(e.currentTarget, e.target as HTMLSpaRouteElement)) {
      e.preventDefault();
      transitioningElements.add(e.target as Node);
      if (!isTransitioning) {
        return { isTransitioning: true, hasRendered: true };
      }
    } else {
      return { hasRendered: true };
    }
  })
  .onEvent("spa-route-error", (e) => {
    e.stopPropagation();
    e.preventDefault();
    return {
      runCallbacks: [false],
      emit: ["spa-manager-transition-error", { detail: e.detail }],
    };
  })
  .onEvent("spa-route-make-update", (e) => {
    e.stopPropagation();
    const { transitioningElements, routeCallbacks } = e.currentTarget;
    if (transitioningElements.has(e.target as Node)) {
      e.preventDefault();
      transitioningElements.delete(e.target as Node);
      routeCallbacks!.push(e.detail);
      return {
        attemptTransitionDebounced: [],
      };
    }
  })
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
