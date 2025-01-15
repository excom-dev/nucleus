import { Nucleus } from "../../nucleus";
import { router } from "./router";
import { wrapTemplateElement, Transition } from "../../common";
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
      success: "boolean",
      loading: "boolean",
      error: "string",
      route: "string",
      activeUrl: "string",
      noTransition: "boolean",
      resetBackScroll: "boolean",
      preserveForwardScroll: "boolean",
      wentBack: "boolean",
      routeChanged: "effector",
      router: "object",
      templatePromise: "object",
    },
  })
)
  .onConstructed((element) => ({
    router,
    routeChanged: ({ match, back }: { match: boolean; back: boolean }) => ({
      activeUrl: match
        ? location.pathname + location.search + location.hash
        : null,
      wentBack: back,
      emit:
        !element.isDisabled && match
          ? [back ? "navigated-back" : "navigated-forward"]
          : undefined,
    }),
  }))
  .onPropSet("route", ({ route, routeChanged, templateRef, children }) => {
    router.on(route!, routeChanged!);
    // force listener to run. This is necessary for routes that are registered asynchronously
    runRoutes();
    return (
      !templateRef &&
      children?.[0]?.localName !== "template" && { templateRef: route }
    );
  })
  .onPropUnset("route", ({ routeChanged }, { oldValue }) => {
    router.off(oldValue, routeChanged);
  })
  .onPropUnset("isDisabled", (element) => {
    // if isDisabled is removed, the activeUrl logic should be run
    const { activeUrl, loading } = element;
    runRoutes();
    if (activeUrl) {
      return activeCb({ loading });
    } else {
      return inactiveCb(element);
    }
  })
  .onPropSet("activeUrl", ({ loading, isDisabled }) => {
    if (!isDisabled) {
      return activeCb({ loading });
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
      } else if (!currentTarget.children?.length && detail?.length) {
        e.preventDefault();
        const transition = await Transition.queue(
          "render",
          () => {
            currentTarget.replaceChildren(...detail);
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
  })
  .onPropSet("success", (el) => {
    const { wentBack, resetBackScroll, preserveForwardScroll } = el;
    if (wentBack && !resetBackScroll) {
      window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
    }
    if (!wentBack && !preserveForwardScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

function activeCb({ loading }) {
  return (
    !loading && {
      loading: true,
      success: false,
      error: null,
      templatePromise: null,
    }
  );
}

function inactiveCb(el) {
  if (el.children?.length) {
    Transition.queue("unrender", () => {
      el.replaceChildren();
    });
  }
  return {
    success: false,
    loading: false,
    error: null,
  };
}
