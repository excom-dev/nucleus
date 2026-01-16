import { ListenerElementBase } from "@excom-dev/common/element-bases/listener-element-base";
import { RouteElementBase } from "@excom-dev/common/element-bases/route-element-base";
import { bindParamsToString } from "@excom-dev/common";
import { router, Route } from "@excom-dev/common/router";

import { urlMatchesHref } from "./utils";
import { Nucleus } from "@excom-dev/nucleus";
import { CommonLogger } from "@excom-dev/common/logger";

export const SpaA = Nucleus.compose([
  ListenerElementBase,
  RouteElementBase,
  Nucleus({
    tag: "spa-a",
    props: {
      // options
      routeAction: String,
      documentTitle: String,
      transitionTypes: DOMTokenList,
      // state
      isActive: Boolean,
      wasActive: Boolean,
      // private
      routeInstance: Route,
    },
  }),
])
  .defineMethods({
    actionHandler: ({
      routeAction,
      routeHref,
      attributes,
      documentTitle,
      transitionTypes,
    }) => {
      if (routeAction === "back" && router.canGoBack()) {
        router.back();
      } else if (routeAction === "forward" && router.canGoForward()) {
        router.forward();
      } else if (routeHref) {
        // if cannot go back or forward, fallback to push if route-href is set
        const href = bindParamsToString(routeHref, "param", attributes);
        router[routeAction === "replace" ? "replaceState" : "pushState"]({
          url: href,
          title: documentTitle ?? undefined,
          ttypes: transitionTypes ?? undefined,
        });
      } else {
        CommonLogger.error(
          "spa-a",
          routeAction === "back"
            ? "Cannot go back"
            : routeAction === "forward"
            ? "Cannot go forward"
            : "No route-href provided"
        );
      }
    },
    routeChanged: ({ routeHref, attributes }, { move, previous, next }) => {
      const href = bindParamsToString(routeHref!, "param", attributes, {
        preserveMissing: true,
      });
      return {
        isActive: urlMatchesHref(location.href, href),
        wasActive:
          // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
          move === "back" && next?.url
            ? urlMatchesHref(next.url, href)
            : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
            ["forward", "push", "replace"].includes(move) && previous?.url
            ? urlMatchesHref(previous.url, href)
            : false,
      };
    },
  })
  .onPropChanged(
    "routeHref",
    ({ routeHref }) =>
      !routeHref && {
        // if routeHref is unset, reset isActive
        isActive: false,
      }
  )
  .onConnected(
    ({ triggerOn, triggerOnLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !triggerOn?.length &&
      !triggerOnLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
