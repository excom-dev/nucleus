import { Nucleus } from "../../nucleus";
import { router } from "./router";
import { wrapTemplateElement, Transition, getChildren } from "../../common";
import { debounce } from "throttle-debounce";

Transition.init();

// globally debounced
const runRoutes = debounce(5, () => {
  router.runRoutes();
});

export const SpaRoute = wrapTemplateElement(
  Nucleus({
    tag: "spa-route",
    props: {
      templateRef: "string",
      isDisabled: "boolean",
      isSuccess: "boolean",
      isLoading: "boolean",
      isError: "boolean",
      routeHref: "string",
      activeUrl: "string",
      matchNested: "boolean",
      noTransition: "boolean",
      scrollBehavior: "string",
      resetBackScroll: "boolean",
      preserveForwardScroll: "boolean",
      wentBack: "boolean",
      routeChanged: "effector",
      templatePromise: "object",
      router: "object",
      transitionManager: "object",
      renderChildren: "effector",
      abortRequest: "effector",
    },
  })
)
  .onConstructed((element) => ({
    router,
    transitionManager: Transition,
    routeChanged: ({ match, back }: { match: boolean; back: boolean }) => {
      return {
        activeUrl: match
          ? location.pathname + location.search + location.hash
          : null,
        wentBack: match ? back : false,
        emit: !element.isDisabled &&
          match && [back ? "spa-route-back" : "spa-route-forward"],
      };
    },
  }))
  .onConnected(({ routeHref, routeChanged, matchNested }) => {
    if (routeHref) {
      router.on(routeHref, routeChanged!, { matchNested });
      // force listener to run. This is necessary for routes that are registered asynchronously
      runRoutes();
    }
  })
  .onPropChanged(
    ["routeHref", "didOnConnected"],
    (
      { routeChanged, matchNested, didOnConnected },
      { name, oldValue, newValue }
    ) => {
      // if routeHref is set after element is connected, re-register the route
      if (didOnConnected && name === "routeHref") {
        if (oldValue) {
          router.off(oldValue, routeChanged);
        }
        if (newValue) {
          router.on(newValue, routeChanged!, { matchNested });
        }
        runRoutes();
      }
    }
  )
  .onPropChanged(
    ["matchNested", "didOnConnected"],
    (
      { routeHref, routeChanged, matchNested, didOnConnected },
      { name, oldValue, newValue }
    ) => {
      // if matchNested is set after element is connected, re-register the route
      if (didOnConnected && routeHref && name === "matchNested") {
        if (oldValue) {
          router.off(routeHref, routeChanged);
        }
        if (newValue) {
          router.on(routeHref, routeChanged!, { matchNested });
        }
        runRoutes();
      }
    }
  )
  .onPropUnset("isDisabled", (element) => {
    // if isDisabled is removed, the activeUrl logic should be run
    const { activeUrl, isLoading } = element;
    runRoutes();
    if (activeUrl) {
      return activeCb({ isLoading });
    } else {
      return inactiveCb(element);
    }
  })
  .onPropSet("activeUrl", ({ isLoading, isDisabled }) => {
    if (!isDisabled) {
      return activeCb({ isLoading });
    }
  })
  .onPropUnset("activeUrl", (el) => {
    // second disabled check necessary here so activeUrl cannot trigger unrender via programmatic prop set
    if (!el.isDisabled) {
      return inactiveCb(el);
    }
  })
  .onEvent("spa-route-insert", async (e) => {
    const { currentTarget, detail } = e;
    if (!currentTarget.isDisabled) {
      if (Transition.firstLoad) {
        Transition.firstLoad = false;
      } else {
        const children = getChildren(currentTarget).otherChildren;
        if (!children?.length && detail?.length) {
          e.preventDefault();
          const transition = await Transition.queue(
            "render",
            () => {
              currentTarget.renderChildren(detail);
            },
            { skipTransition: currentTarget.noTransition }
          );
          return {
            emit: [
              "spa-route-transition",
              {
                detail: {
                  transition,
                  router: currentTarget.router,
                },
              },
            ],
          };
        }
      }
    }
  })
  .onPropSet("isSuccess", (el) => {
    const { wentBack, resetBackScroll, preserveForwardScroll } = el;
    if (wentBack && !resetBackScroll) {
      window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
    }
    if (!wentBack && !preserveForwardScroll) {
      window.scrollTo({
        top: 0,
        behavior: (el.scrollBehavior as ScrollBehavior) || "smooth",
      });
    }
  });

function activeCb({ isLoading }) {
  return (
    !isLoading && {
      isLoading: true,
      isSuccess: false,
      isError: false,
      templatePromise: null,
    }
  );
}

function inactiveCb(el) {
  const children = getChildren(el).otherChildren;
  if (children?.length) {
    Transition.queue(
      "unrender",
      () => {
        el.renderChildren([]);
      },
      { skipTransition: el.noTransition }
    );
  }
  if (el.templatePromise) {
    return {
      abortRequest: [],
    };
  } else {
    return {
      isSuccess: false,
      isLoading: false,
      isError: false,
    };
  }
}
