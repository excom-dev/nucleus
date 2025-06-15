import { debounce } from "throttle-debounce";
import { RenderContentSuperClass } from "../../common/super-classes/render-content-super-class";
import { router } from "./router";

// globally debounced
const runRoutes = debounce(5, () => {
  router.runRoutes();
});

const getCurrentUrl = () => location.pathname + location.search + location.hash;

export const SpaRoute = RenderContentSuperClass.extend({
  tag: "spa-route",
  props: {
    routeHref: "string",
    matchNested: "boolean",
    noTransition: "boolean",
    scrollBehavior: "string",
    resetBackScroll: "boolean",
    preserveForwardScroll: "boolean",
    wentBack: "boolean",
    data: "object",
    routeChanged: "effector",
    router: "object",
    testRef: {
      type: "string",
      defaultValue: (...args) => console.log("testRef", ...args),
    }
  },
})
  .onConstructed((element) => ({
    buildRef: () => ({
      returns: element.templateRef
        ? element.templateRef
        : element.children?.[0]?.localName === "template"
        ? ":scope > template"
        : element.isActive
        ? getCurrentUrl()
        : element.routeHref,
    }),
    router,
    routeChanged: ({ match, back, path, params, applied, state }) => {
      return {
        isActive: !!match,
        wentBack: match ? back : false,
        emit: match && [back ? "spa-route-back" : "spa-route-forward"],
        data: !!match
          ? {
              // router data
              match,
              back,
              path,
              params,
              applied,
              state,
              // element options
              routeHref: element.routeHref,
              matchNested: element.matchNested,
              resetBackScroll: element.resetBackScroll,
              preserveForwardScroll: element.preserveForwardScroll,
              scrollBehavior: element.scrollBehavior,
              noTransition: element.noTransition,
            }
          : null,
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
      { routeChanged, matchNested, didOnConnected, routeHref },
      { name, oldValue }
    ) => {
      // if routeHref is set after element is connected, re-register the route
      if (didOnConnected && name === "routeHref") {
        if (oldValue) {
          router.off(oldValue, routeChanged);
        }
        if (routeHref) {
          router.on(routeHref, routeChanged!, { matchNested });
        }
        runRoutes();
      }
    }
  )
  .onPropChanged(
    ["matchNested", "didOnConnected"],
    (
      { routeHref, routeChanged, matchNested, didOnConnected },
      { name, oldValue }
    ) => {
      // if matchNested is set after element is connected, re-register the route
      if (didOnConnected && routeHref && name === "matchNested") {
        if (oldValue) {
          router.off(routeHref, routeChanged);
        }
        if (matchNested) {
          router.on(routeHref, routeChanged!, { matchNested });
        }
        runRoutes();
      }
    }
  )
  .onEventDefault("element-rendered-children", (e) => {
    const { wentBack, resetBackScroll, preserveForwardScroll, scrollBehavior } =
      e.target;
    if (wentBack && !resetBackScroll) {
      window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
    }
    if (!wentBack && !preserveForwardScroll) {
      window.scrollTo({
        top: 0,
        behavior: (scrollBehavior as ScrollBehavior) || "smooth",
      });
    }
  });
