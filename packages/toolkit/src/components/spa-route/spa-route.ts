import { RenderContentBase } from "@excom-dev/common/element-bases/render-content-base";
import { RouteElementBase } from "@excom-dev/common/element-bases/route-element-base";
import { RouteData } from "@excom-dev/common/router";
import { bindParamsToString } from "@excom-dev/common";

import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

export const SpaRoute = Nucleus.compose([
  RenderContentBase,
  RouteElementBase,
  Nucleus({
    tag: "spa-route",
    props: {
      // options
      noTransition: Boolean,
      scrollBehavior: String,
      resetBackScroll: Boolean,
      preserveForwardScroll: Boolean,
      // state
      wasActive: Boolean,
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
        routeInstance,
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
              ? routeInstance.match(routeData.next.url)?.match?.[0]
              : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
              ["forward", "push", "replace"].includes(routeData.move!) &&
                routeData.previous?.url
              ? routeInstance.match(routeData.previous.url)?.match?.[0]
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
  .onEventDefault(
    "element-rendered-children",
    ({ data, resetBackScroll, preserveForwardScroll, scrollBehavior }) => {
      if (data?.move === "back" && !resetBackScroll) {
        window.scrollTo(data.active.scrollX || 0, data.active.scrollY || 0);
      }
      if (data?.move !== "back" && !preserveForwardScroll) {
        window.scrollTo({
          top: data.active.scrollY || 0,
          left: data.active.scrollX || 0,
          behavior: (scrollBehavior as ScrollBehavior) || "instant",
        });
      }
    }
  );
