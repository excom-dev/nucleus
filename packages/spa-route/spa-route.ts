import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitRouteData } from "@excom-dev/uikit-router";

/**
 * One screen of a single-page app. Matches `route-href` / `route-regex`, then renders its `<template>` while active and unrenders on the way out. Place inside `<spa-manager>` for view transitions and coordinated scroll.
 *
 * @summary Declarative SPA screen — URL match → render.
 *
 * @example
 * <spa-manager>
 *   <spa-route route-href="/">
 *     <template><home-page></home-page></template>
 *   </spa-route>
 *   <spa-route route-href="/users/:id">
 *     <template><user-page></user-page></template>
 *   </spa-route>
 * </spa-manager>
 *
 * @example
 * <!-- 404 fallback: only activates if no preceding sibling matched -->
 * <spa-manager>
 *   <spa-route route-href="/known"><template>Known</template></spa-route>
 *   <spa-route route-regex=".*" is-fallback>
 *     <template>Not found</template>
 *   </spa-route>
 * </spa-manager>
 *
 * @child template - Screen content. Cloned (or reused with `persist-content`) on activation.
 */
export const SpaRoute = Nucleus.compose([
  RenderableElement,
  RoutableElement,
  Nucleus({
    tag: "spa-route",
    props: {
      /**
       * @option
       * Opt this route out of the parent `<spa-manager>` View Transition. Still renders/unrenders — just without the cross-fade.
       */
      noTransition: Boolean,
      /**
       * @option
       * Scroll restoration behavior on forward navigations (`push` / `replace` / `forward`). Ignored on `back` (those snap unless `reset-back-scroll`).
       * @default instant
       * @values auto | instant | smooth
       */
      scrollBehavior: String,
      /**
       * @option
       * Skip restoring the saved scroll position on `back` into this route.
       */
      resetBackScroll: Boolean,
      /**
       * @option
       * Leave scroll unchanged on forward entry (`push` / `replace` / `forward`).
       */
      preserveForwardScroll: Boolean,
      /**
       * @option
       * Only activate when this route matches *and* no earlier sibling `<spa-route>` is already active. Pair with a permissive `route-regex` (e.g. `.*`) for 404 catch-alls.
       */
      isFallback: Boolean,
      /**
       * @state
       * Set briefly while navigating away. Style outgoing screens / card-expansion exits with `spa-route[was-active]`.
       */
      wasActive: Boolean,
      /**
       * Active route payload for this activation (`null` when inactive). Not reflected as an attribute.
       */
      data: Object as unknown as ConstructorType<UIKitRouteData>,
      // private
      routeParams: Object as unknown as ConstructorType<
        UIKitRouteData["params"]
      >,
    },
  }),
])
  .defineMethods({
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
      return {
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
      };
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
