import { Nucleus } from "@excom-dev/nucleus";
import { UIKitRoute, uikitRouter } from "@excom-dev/uikit-router";

export const RoutableElement = Nucleus({
  tag: "noop-tag",
  props: {
    routeHref: String,
    routeRegex: String,
    matchNested: Boolean,
    // private state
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
