import { urlMatchesHref } from "./src/utils";
import { ListenableElement } from "@excom-dev/listenable-element";
import { Nucleus } from "@excom-dev/nucleus";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { UIKitRoute, uikitRouter } from "@excom-dev/uikit-router";

/**
 * SPA link is a clickable/listenable element and navigates the app
 * without a full page reload. Set `route-href` to the
 * destination URL; the element automatically reflects whether that URL
 * is currently or previously active so you can style it via CSS.
 *
 * @example
 * <spa-a route-href="/pricing">
 *   Pricing
 * </spa-a>
 *
 * @example
 * <!-- Replace the current history entry instead of pushing a new one -->
 * <spa-a route-href="/login" route-action="replace">
 *   Sign in
 * </spa-a>
 */
export const SpaA = Nucleus.compose([
  ListenableElement,
  RoutableElement,
  Nucleus({
    tag: "spa-a",
    props: {
      /**
       * @option
       * How to navigate when clicked: `push` (default) adds a history
       * entry, `replace` swaps the current one, `back` / `forward` walk
       * the browser history.
       */
      routeAction: String,
      /**
       * @option
       * Title to apply to `document.title` after navigation.
       */
      documentTitle: String,
      /**
       * @option
       * Space-separated View Transition types to apply to the navigation
       * (see the CSS View Transitions API).
       */
      transitionTypes: DOMTokenList,
      /**
       * @option
       * Whether to strictly match the URL hash when checking if the current URL matches `route-href` when setting `is-active`.
       */
      matchHash: Boolean,
      /**
       * @state
       * `true` while the current URL matches `route-href`. Style active
       * links with `spa-a[is-active] { ... }`.
       */
      isActive: Boolean,
      /**
       * @state
       * `true` when the previous URL matched `route-href`. Useful for
       * animating outgoing links during navigation.
       */
      wasActive: Boolean,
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
    routeChanged: ({ routeHref, matchHash }, { move, previous, next }) => {
      return {
        isActive: urlMatchesHref(location.href, routeHref!, {
          ignoreHash: !matchHash,
        }),
        wasActive:
          // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
          move === "back" && next?.url
            ? urlMatchesHref(next.url, routeHref!, { ignoreHash: !matchHash })
            : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
              ["forward", "push", "replace"].includes(move) && previous?.url
              ? urlMatchesHref(previous.url, routeHref!, {
                  ignoreHash: !matchHash,
                })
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
    ({ listenFor, listenForLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !listenFor?.length &&
      !listenForLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
