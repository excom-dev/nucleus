import { urlMatchesHref } from "./src/utils";
import { ListenableElement } from "@excom-dev/listenable-element";
import { Nucleus } from "@excom-dev/nucleus";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { UIKitRoute, uikitRouter } from "@excom-dev/uikit-router";

export const SpaA = Nucleus.compose([
  ListenableElement,
  RoutableElement,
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
      routeInstance: UIKitRoute,
    },
  }),
])
  .defineMethods({
    actionHandler: ({
      routeAction,
      routeHref,
      documentTitle,
      transitionTypes,
    }) => {
      if (routeAction === "back" && uikitRouter.canGoBack()) {
        uikitRouter.back();
      } else if (routeAction === "forward" && uikitRouter.canGoForward()) {
        uikitRouter.forward();
      } else if (routeHref) {
        // if cannot go back or forward, fallback to push if route-href is set
        uikitRouter[routeAction === "replace" ? "replaceState" : "pushState"]({
          url: routeHref,
          title: documentTitle ?? undefined,
          ttypes: transitionTypes ?? undefined,
        });
      } else {
        UIKitLogger.error(
          "spa-a",
          routeAction === "back"
            ? "Cannot go back"
            : routeAction === "forward"
              ? "Cannot go forward"
              : "No route-href provided"
        );
      }
    },
    routeChanged: ({ routeHref }, { move, previous, next }) => {
      return {
        isActive: urlMatchesHref(location.href, routeHref!),
        wasActive:
          // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
          move === "back" && next?.url
            ? urlMatchesHref(next.url, routeHref!)
            : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
              ["forward", "push", "replace"].includes(move) && previous?.url
              ? urlMatchesHref(previous.url, routeHref!)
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
