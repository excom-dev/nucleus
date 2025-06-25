import { RenderContentBase } from "../../common/element-bases/render-content-base";
import { router } from "./router";
import { bindParamsToString } from "../../common";

export const SpaRoute = RenderContentBase.extend({
  tag: "spa-route",
  props: {
    routeHref: "string",
    matchNested: "boolean",
    noTransition: "boolean",
    scrollBehavior: "string",
    resetBackScroll: "boolean",
    preserveForwardScroll: "boolean",
    data: "object",
    routeParams: "object",
    routeChanged: "effector",
    router: "object",
  },
})
  .onConstructed((element) => ({
    router,
    getRef: () => ({
      returns: bindParamsToString(
        element.templateRef || "",
        "",
        element.routeParams || {}
      ),
    }),
    routeChanged: ({ match, back, path, params, applied, state }) => {
      return [
        {
          // set `routeParams` before anything else, so they can be bound to `templateRef`, if necessary
          routeParams: params,
        },
        {
          isActive: !!match,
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
        },
      ];
    },
  }))
  .onConnected(({ routeHref, routeChanged, matchNested }) => {
    if (routeHref) {
      router.on(routeHref, routeChanged!, { matchNested });
    }
  })
  .onDisconnected(({ routeHref, routeChanged }) => {
    if (routeHref) {
      router.off(routeHref, routeChanged!);
    }
  })
  .onPropChanged(
    ["routeHref", "didOnConnected"],
    (
      { routeHref, matchNested, routeChanged, didOnConnected },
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
      }
    }
  )
  .onPropChanged(
    ["matchNested", "didOnConnected"],
    (
      { routeHref, matchNested, routeChanged, didOnConnected },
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
      }
    }
  )
  .onEventDefault("element-rendered-children", (e) => {
    const { data, resetBackScroll, preserveForwardScroll, scrollBehavior } =
      e.target;
    if (data?.back && !resetBackScroll) {
      window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
    }
    if (!data?.back && !preserveForwardScroll) {
      window.scrollTo({
        top: 0,
        behavior: (scrollBehavior as ScrollBehavior) || "smooth",
      });
    }
  });
