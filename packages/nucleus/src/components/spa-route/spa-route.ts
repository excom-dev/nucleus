import { RenderContentBase } from "../../common/element-bases/render-content-base";
import { router, RouteData } from "./router";
import { bindParamsToString } from "../../common";
import { ConstructorType, Nucleus } from "../../nucleus";

export const SpaRoute = Nucleus.compose([
  RenderContentBase,
  Nucleus({
    tag: "spa-route",
    props: {
      // options
      routeHref: String,
      matchNested: Boolean,
      noTransition: Boolean,
      scrollBehavior: String,
      resetBackScroll: Boolean,
      preserveForwardScroll: Boolean,
      // state
      data: Object as unknown as ConstructorType<RouteData>,
      // private
      routeParams: Object as unknown as ConstructorType<RouteData["params"]>,
    },
  }),
])
  .defineMethods({
    getRef: ({ templateRef, routeParams }) => ({
      returns: bindParamsToString(templateRef || "", "", routeParams || {}),
    }),
    routeChanged: (
      {
        routeHref,
        matchNested,
        resetBackScroll,
        preserveForwardScroll,
        scrollBehavior,
        noTransition,
      },
      routeData: RouteData
    ) => {
      return [
        {
          // set `routeParams` before anything else, so they can be bound to `templateRef`, if necessary
          routeParams: routeData.params,
        },
        {
          isActive: !!routeData.match,
          data: !!routeData.match
            ? {
                // router data
                ...routeData,
                // element options
                routeHref,
                matchNested,
                resetBackScroll,
                preserveForwardScroll,
                scrollBehavior,
                noTransition,
              }
            : null,
        },
      ];
    },
  })
  .onDisconnected(({ routeHref, routeChanged }) => {
    if (routeHref) {
      router.off(routeHref, routeChanged!);
    }
  })
  .onPropChanged(
    "routeHref",
    ({ routeHref, matchNested, routeChanged }, previous) => {
      // if routeHref is set after element is connected, re-register the route
      if (previous.routeHref || "matchNested" in previous) {
        router.off((previous.routeHref || routeHref)!, routeChanged);
      }
      if (routeHref) {
        router.on(routeHref, routeChanged!, { matchNested });
      }
    }
  )
  .onEventDefault(
    "element-rendered-children",
    ({ data, resetBackScroll, preserveForwardScroll, scrollBehavior }) => {
      if (data?.move === "back" && !resetBackScroll) {
        window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
      }
      if (data?.move !== "back" && !preserveForwardScroll) {
        window.scrollTo({
          top: 0,
          behavior: (scrollBehavior as ScrollBehavior) || "instant",
        });
      }
    }
  );
