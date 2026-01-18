import { router, Route } from "@excom-dev/common/router";
import { Nucleus } from "@excom-dev/nucleus";

export const RouteElementBase = Nucleus({
  tag: "noop-tag",
  props: {
    routeHref: String,
    matchNested: Boolean,
    // private state
    routeInstance: Route,
  },
})
  .defineMethods({
    routeChanged: () => {
      throw new Error("routeChanged must be implemented");
    },
  })
  .onConnected(
    ({ routeHref, routeChanged, matchNested, isMoving, wasMounted }) => {
      if (isMoving) return;
      return (
        wasMounted &&
        routeHref && {
          routeInstance: new Route(routeHref, routeChanged, { matchNested }),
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
    "routeHref",
    ({ routeHref, routeChanged, matchNested }, previous) => {
      let routeInstance;
      if (previous?.routeHref) {
        routeInstance = null;
      }
      if (routeHref) {
        routeInstance = new Route(routeHref, routeChanged, { matchNested });
      }
      return { routeInstance };
    }
  )
  .onPropChanged("routeInstance", ({ routeInstance }, previous) => {
    if (previous?.routeInstance) {
      router.off(previous.routeInstance);
    }
    if (routeInstance) {
      router.on(routeInstance);
    }
  });

