import { functionalMutator, Nucleus } from "../../nucleus";
import { router } from "./router";
import { wrapTemplateElement, Transition } from "../../common";

Transition.init();

export const SpaRoute = wrapTemplateElement(
  Nucleus({
    tag: "spa-route",
    props: {
      templateRef: "string",
      success: "boolean",
      loading: "boolean",
      error: "string",
      route: "string",
      activeUrl: "string",
      noTransition: "boolean",
      resetBackScroll: "boolean",
      preserveForwardScroll: "boolean",
      wentBack: "boolean",
      routeChanged: "object",
      router: "object",
      templatePromise: "object",
    },
  })
)
  .onConstructed((el) => ({
    routeChanged: functionalMutator(
      el,
      ({ match, back }: { match: boolean; back: boolean }) => ({
        activeUrl: !!match
          ? location.pathname + location.search + location.hash
          : null,
        wentBack: !!back,
        emit: !!match
          ? [!!back ? "navigated-back" : "navigated-forward"]
          : undefined,
      })
    ),
    router,
  }))
  .onPropSet("route", ({ route, routeChanged, templateRef }) => {
    router.on(route!, routeChanged!);
    // force listener to run. This is necessary for routes that are registered asynchronously
    router.runRoutes();
    return !templateRef && { templateRef: route };
  })
  .onPropSet(
    "activeUrl",
    ({ templateRef, loading }) =>
      templateRef &&
      !loading && {
        loading: true,
        success: false,
        error: null,
        templatePromise: null,
      }
  )
  .onPropUnset("activeUrl", (el) => {
    Transition.queue("unrender", () => {
      el.replaceChildren();
    });
    return {
      success: false,
      loading: false,
      error: null,
    };
  })
  .onEvent("spa-route-insert", async (e) => {
    const { currentTarget, detail } = e;
    if (Transition.firstLoad) {
      Transition.firstLoad = false;
    } else {
      e.preventDefault();
      const transition = await Transition.queue(
        "render",
        () => {
          currentTarget.replaceChildren(...detail)
          currentTarget.dispatchEvent(new CustomEvent("quark-render", { bubbles: true }));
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
