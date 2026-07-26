import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitRouteData } from "@excom-dev/uikit-router";

/**
 * One screen of a single-page app. Set `route-href` (or `route-regex`) to
 * the URL pattern this route matches; the element activates and renders
 * its `<template>` whenever the current URL matches, and unrenders on
 * navigation away. Place inside a `<spa-manager>` to coordinate view
 * transitions and shared scroll behavior across sibling routes.
 *
 * Composed from `RenderableElement` (template loading + render lifecycle)
 * and `RoutableElement` (URL matching), so every option from those mixins
 * is available — for example `template-ref` to point at a remote
 * fragment, or `match-nested` to keep the route active for child paths.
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
 * @child template - The screen's content. Cloned (or reused, with `persist-content`) into the route on activation.
 */
export const SpaRoute = Nucleus.compose([
  RenderableElement,
  RoutableElement,
  Nucleus({
    tag: "spa-route",
    props: {
      /**
       * @option
       * When set, opts this route out of the parent `<spa-manager>`'s
       * View Transition. The route still renders/unrenders normally;
       * it just does so without the cross-fade animation.
       */
      noTransition: Boolean,
      /**
       * @option
       * `ScrollBehavior` value (`auto`, `instant`, `smooth`) used when
       * restoring forward-navigation scroll position. Defaults to
       * `instant`. Ignored on `back` navigations (those snap immediately
       * unless `reset-back-scroll` is set).
       */
      scrollBehavior: String,
      /**
       * @option
       * When set, `back` navigations onto this route do not restore the
       * previously recorded scroll position; the route is left scrolled
       * to wherever the user already was.
       */
      resetBackScroll: Boolean,
      /**
       * @option
       * When set, forward navigations (`push`, `replace`, `forward`) do
       * not adjust scroll position on activation, leaving the page
       * scrolled to wherever it was before the route became active.
       */
      preserveForwardScroll: Boolean,
      /**
       * @option
       * Marks this route as a fallback: it will only activate if it
       * matches *and* no earlier-in-DOM sibling `<spa-route>` is already
       * active. Use for catch-all 404 routes alongside a permissive
       * `route-regex` like `.*`.
       */
      isFallback: Boolean,
      /**
       * @state
       * `true` immediately after the route was last active, while a
       * navigation away is still in flight. Useful for animating outgoing
       * routes (e.g. `spa-route[was-active] { … }`).
       */
      wasActive: Boolean,
      /**
       * The `UIKitRouteData` payload passed to `routeChanged` for the
       * current activation, augmented with this element's options
       * (`route-href`, `match-nested`, `scroll-behavior`, etc). `null`
       * when the route is inactive. Not reflected as an attribute.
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
