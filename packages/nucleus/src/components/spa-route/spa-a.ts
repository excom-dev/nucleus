import { ListenerElementBase } from "../../common/element-bases/listener-element-base";
import { bindParamsToString } from "../../common";
import { router } from "./router";
import { urlMatchesHref } from "./utils";

export const SpaA = ListenerElementBase.extend({
  tag: "spa-a",
  props: {
    routeHref: "string",
    doesMatch: "boolean",
    cameFrom: "boolean",
    isActive: "boolean",
    routeChanged: "effector",
    goBack: "boolean",
    matchNested: "boolean",
    setIsActive: "effector",
  },
})
  .onConstructed((element) => ({
    setIsActive: (isActive: boolean) => [
      {
        isActive,
      },
      isActive && {
        addBroadcastListener: [
          "spa-manager-done",
          (e) =>
            // if transition did not happen, these objects will be undefined, hence the ?. check
            e.detail?.transition?.finished.then(() =>
              element.setIsActive(false)
            ),
          { once: true },
        ],
      },
    ],
    triggerCallback: () => {
      element.setIsActive(true);
      if (element.goBack) {
        router.back();
      } else if (element.routeHref) {
        const href = bindParamsToString(
          element.routeHref,
          "param",
          element.attributes
        );
        router.pushState(href);
      }
    },
    routeChanged: ({ move, previous, next }) => {
      const href = bindParamsToString(
        element.routeHref!,
        "param",
        element.attributes,
        {
          preserveMissing: true,
        }
      );
      return {
        doesMatch: urlMatchesHref(location.href, href),
        cameFrom:
          // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
          move === "back" && next?.url
            ? urlMatchesHref(next.url, href)
            : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
            move === "forward" && previous?.url
            ? urlMatchesHref(previous.url, href)
            : false,
      };
    },
  }))
  .onConnected(({ routeHref, routeChanged, matchNested }) => {
    if (routeHref) {
      router.on(routeHref, routeChanged, { matchNested });
    }
  })
  .onDisconnected(({ routeHref, routeChanged }) => {
    if (routeHref) {
      router.off(routeHref, routeChanged);
    }
  })
  .onPropChanged("routeHref", ({ routeHref, routeChanged }, { oldValue }) => {
    if (oldValue) {
      router.off(oldValue, routeChanged);
    }
    if (routeHref) {
      router.on(routeHref, routeChanged);
    } else {
      return {
        // if routeHref is unset, reset doesMatch
        doesMatch: false,
      };
    }
  });
