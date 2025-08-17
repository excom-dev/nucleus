import { RenderContentBase } from "../../common/element-bases/render-content-base";
import { router, HandlerData } from "./router";
import { bindParamsToString } from "../../common";
import { Nucleus } from "../../nucleus";

export const SpaRoute = Nucleus.compose([
  RenderContentBase,
  Nucleus({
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
    },
  }),
])
  .defineEffectors({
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
      routeData: HandlerData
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
      if (data?.back && !resetBackScroll) {
        window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
      }
      if (!data?.back && !preserveForwardScroll) {
        window.scrollTo({
          top: 0,
          behavior: (scrollBehavior as ScrollBehavior) || "instant",
        });
      }
    }
  );
