import { Transition } from "../../common";
import { Nucleus } from "../../nucleus";
import { debounce } from "throttle-debounce";

const CONFIG = {
  tag: "spa-manager",
  props: {
    data: "object",
    transitionManager: "object",
    transitioningElements: "object",
    isTransitioning: "boolean",
    hasRendered: "boolean",
    transitionFirstRender: "boolean",
    routeCallbacks: "array",
    attemptTransition: "effector",
    attemptTransitionDebounced: "effector",
    runCallbacks: "effector",
    fireDidTransition: "effector",
    noTransition: "boolean",
  },
} as const;

export const SpaManager = Nucleus<
  {
    transitioningElements: Set<Node>;
    transitionManager: InstanceType<typeof Transition>;
  },
  typeof CONFIG
>(CONFIG)
  .onConstructed((element) => ({
    transitionManager: new Transition(),
    transitioningElements: new Set(),
    routeCallbacks: [],
    attemptTransition: () => {
      if (element.transitioningElements.size === 0) {
        return {
          emit: [
            "spa-manager-will-transition",
            {
              detail: {
                transition: element.transitionManager.promise,
              },
            },
          ],
        };
      }
    },
    attemptTransitionDebounced: debounce(
      // debounced to allow all routes to finish emitting events
      1,
      () => element.attemptTransition()
    ),
    runCallbacks: () => {
      element.routeCallbacks!.forEach((cb) => cb());
      setTimeout(() => element.fireDidTransition, 0);
      return {
        routeCallbacks: [],
        transitioningElements: new Set(),
        isTransitioning: false,
      };
    },
    fireDidTransition: () => ({
      emit: ["spa-manager-did-transition"],
    }),
  }))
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
      runCallbacks: [],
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
  .onEventDefault("spa-manager-will-transition", (e) => {
    e.target.transitionManager.start(e.target.runCallbacks).end();
  });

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
