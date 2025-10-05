import { RenderContentBase } from "../../common/element-bases/render-content-base";
import { router, Route, RouteData } from "./router";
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
      wasActive: Boolean,
      data: Object as unknown as ConstructorType<RouteData>,
      routeObject: Object as unknown as ConstructorType<Route>,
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
        routeObject,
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
          wasActive:
            // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
            routeData.move === "back" && routeData.next?.url
              ? router.matchRoute(routeData.next.url, routeObject)?.match?.[0]
              : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
              ["forward", "new"].includes(routeData.move) &&
                routeData.previous?.url
              ? router.matchRoute(routeData.previous.url, routeObject)
                  ?.match?.[0]
              : false,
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
      return { routeObject: router.off(routeHref, routeChanged!) };
    }
  })
  .onPropChanged(
    "routeHref",
    ({ routeHref, matchNested, routeChanged }, previous) => {
      // if routeHref is set after element is connected, re-register the route
      let routeObject;
      if (previous.routeHref || "matchNested" in previous) {
        routeObject = router.off(
          (previous.routeHref || routeHref)!,
          routeChanged
        );
      }
      if (routeHref) {
        routeObject = router.on(routeHref, routeChanged!, { matchNested });
      }
      return { routeObject };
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
