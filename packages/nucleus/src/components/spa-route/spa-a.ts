import { ListenerElementBase } from "../../common/element-bases/listener-element-base";
import { bindParamsToString } from "../../common";
import { router } from "./router";
import { urlMatchesHref } from "./utils";
import { Nucleus } from "../../nucleus";

export const SpaA = Nucleus.compose([
  ListenerElementBase,
  Nucleus({
    tag: "spa-a",
    props: {
      // options
      routeHref: "string",
      goBack: "boolean",
      matchNested: "boolean",
      // state
      isActive: "boolean",
      wasActive: "boolean",
    },
  }),
])
  .defineEffectors({
    actionHandler: ({ goBack, routeHref, attributes }) => {
      if (goBack) {
        router.back();
      } else if (routeHref) {
        const href = bindParamsToString(routeHref, "param", attributes);
        router.pushState(href);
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
            move === "forward" && previous?.url
            ? urlMatchesHref(previous.url, href)
            : false,
      };
    },
  })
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
  .onPropChanged("routeHref", ({ routeHref, routeChanged }, previous) => {
    if (previous?.routeHref) {
      router.off(previous.routeHref, routeChanged);
    }
    if (routeHref) {
      router.on(routeHref, routeChanged);
    } else {
      return {
        // if routeHref is unset, reset isActive
        isActive: false,
      };
    }
  })
  .onConnected(
    ({ triggerOn, triggerOnLifecycle, handleEvent }) =>
      !triggerOn.length &&
      !triggerOnLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
