import { Nucleus } from "../../nucleus";
import { router } from "./router";
import {
  wrapTemplateElement,
  Transition,
  getChildren,
  replaceNonTemplateChildren,
} from "../../common";
import { debounce } from "throttle-debounce";
import { stripTrailingSlash } from "./utils";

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
      preserveSlash: "boolean",
      noTransition: "boolean",
      scrollBehavior: "string",
      resetBackScroll: "boolean",
      preserveForwardScroll: "boolean",
      wentBack: "boolean",
      routeChanged: "effector",
      templatePromise: "object",
      router: "object",
      transitionManager: "object",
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
          match && [back ? "navigated-back" : "navigated-forward"],
      };
    },
  }))
  .onPropSet(
    "routeHref",
    ({ routeHref, routeChanged, templateRef, preserveSlash, children }) => {
      router.on(
        preserveSlash ? routeHref : stripTrailingSlash(routeHref),
        routeChanged!
      );
      // force listener to run. This is necessary for routes that are registered asynchronously
      runRoutes();
      return (
        !templateRef &&
        children?.[0]?.localName !== "template" && { templateRef: routeHref }
      );
    }
  )
  .onPropUnset("routeHref", ({ routeChanged }, { oldValue }) => {
    router.off(oldValue, routeChanged);
  })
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
              replaceNonTemplateChildren(currentTarget, detail);
              currentTarget.dispatchEvent(
                new CustomEvent("quark-render", { bubbles: true })
              );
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
    Transition.queue("unrender", () => {
      replaceNonTemplateChildren(el, []);
    });
  }
  if (el.templatePromise) {
    el.templatePromise.reject("CANCELLED");
  } else {
    return {
      isSuccess: false,
      isLoading: false,
      isError: false,
    };
  }
}
