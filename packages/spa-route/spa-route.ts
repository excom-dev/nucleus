import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitRouteData } from "@excom-dev/uikit-router";
import { bindParamsToString } from "@excom-dev/uikit-utils";

export const SpaRoute = Nucleus.compose([
  RenderableElement,
  RoutableElement,
  Nucleus({
    tag: "spa-route",
    props: {
      // options
      noTransition: Boolean,
      scrollBehavior: String,
      resetBackScroll: Boolean,
      preserveForwardScroll: Boolean,
      // if isFallback is true, route matched, but there is another route (ONLY PREVIOUS IN THE DOM) that is active, do not activate
      isFallback: Boolean,
      // state
      wasActive: Boolean,
      data: Object as unknown as ConstructorType<UIKitRouteData>,
      // private
      routeParams: Object as unknown as ConstructorType<
        UIKitRouteData["params"]
      >,
    },
  }),
])
  .defineMethods({
    getRef: ({ templateRef, routeParams }) => ({
      returns: bindParamsToString(templateRef || "", "", routeParams || {}),
    }),
    routeChanged: (element, routeData: UIKitRouteData) => {
      const {
        isFallback,
        routeHref,
        routeInstance,
        matchNested,
        resetBackScroll,
        preserveForwardScroll,
        scrollBehavior,
        noTransition,
      } = element;
      if (!routeInstance) return;
      let isNowActive = !!routeData.match;
      if (
        // if isFallback is true, route matched, but there is another route that is active, do not activate
        isFallback &&
        isNowActive &&
        element.matches("spa-manager:has(spa-route[is-active]) spa-route")
      ) {
        isNowActive = false;
      }
      return [
        {
          // set `routeParams` before anything else, so they can be bound to `templateRef`, if necessary
          routeParams: isNowActive ? routeData.params : null,
        },
        {
          isActive: isNowActive,
          wasActive: !isNowActive
            ? // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
              routeData.move === "back" && routeData.next?.url
              ? routeInstance.match(routeData.next.url)?.match?.[0]
              : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
                ["forward", "push", "replace"].includes(routeData.move!) &&
                  routeData.previous?.url
                ? routeInstance.match(routeData.previous.url)?.match?.[0]
                : false
            : false,
          data: isNowActive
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
      if (!data) return;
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
