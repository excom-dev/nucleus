import { Nucleus } from "@excom-dev/nucleus";
import { UIKitRoute, uikitRouter } from "@excom-dev/uikit-router";

/**
 * Composition base that makes an element route-aware. Not a registered
 * element on its own — compose it via
 * `Nucleus.compose([RoutableElement, ...])` and the consumer element
 * gains the attributes and behaviors below.
 *
 * @summary Composition base that notifies a composed element when the current URL matches a pattern.
 */
export const RoutableElement = Nucleus({
  tag: "noop-tag",
  props: {
    /**
     * @option
     * URL pattern to match against the current route. Supports named
     * placeholders (e.g. `/users/:id`) and wildcards. Either this or
     * `route-regex` must be set for the element to react to navigation.
     */
    routeHref: String,
    /**
     * @option
     * Regular expression string to match against the current URL, as an
     * alternative to `route-href` when you need more flexibility.
     */
    routeRegex: String,
    /**
     * @option
     * Also match when the current URL is a nested path of `route-href`
     * (e.g. `/users` matches `/users/42`).
     */
    matchNested: Boolean,
    routeInstance: UIKitRoute,
  },
})
  .defineMethods({
    routeChanged: () => {
      throw new Error("routeChanged must be implemented");
    },
  })
  .onConnected(
    ({
      routeHref,
      routeRegex,
      routeChanged,
      matchNested,
      isMoving,
      wasMounted,
    }) => {
      if (isMoving) return;
      return (
        wasMounted &&
        (routeHref || routeRegex) && {
          routeInstance: new UIKitRoute(
            (routeHref || new RegExp(routeRegex!))!,
            routeChanged,
            {
              matchNested,
            }
          ),
          _usedRouteProp: "routeHref",
        }
      );
    }
  )
  .onDisconnected(({ routeHref, isMoving }) => {
    if (isMoving) return;
    return (
      routeHref && {
        routeInstance: null,
      }
    );
  })
  .onPropChanged(
    ["routeHref", "routeRegex"],
    ({ routeHref, routeRegex, routeChanged, matchNested }, previous) => {
      let routeInstance;
      if (previous?.routeHref || previous?.routeRegex) {
        // if previous routeInstance was set, remove it
        routeInstance = null;
      }
      if (routeHref || routeRegex) {
        // if new route, set a new routeInstance, which will also remove the previous one
        routeInstance = new UIKitRoute(
          (routeHref || new RegExp(routeRegex!))!,
          routeChanged,
          { matchNested }
        );
      }
      return { routeInstance };
    }
  )
  .onPropChanged("routeInstance", ({ routeInstance }, previous) => {
    if (previous?.routeInstance) {
      uikitRouter.off(previous.routeInstance);
    }
    if (routeInstance) {
      uikitRouter.on(routeInstance);
    }
  });
