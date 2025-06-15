import { bindAttributesToString } from "../../common";
import { EventTrigger } from "../event-trigger";
import { router } from "./router";
import { urlMatchesHref } from "./utils";

export const SpaA = EventTrigger.extend({
  tag: "spa-a",
  props: {
    routeHref: "string",
    isActive: "boolean",
    routeChanged: "effector",
    goBack: "boolean",
    matchNested: "boolean",
    // event trigger props
    triggerOn: "tokens",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    targetRef: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
  },
});
// TODO this unregistering is unnecessary, since effector is overridden below
SpaA.offConstructed(EventTrigger.constructedCallbacks[0]);
SpaA
  // @ts-ignore
  .onConstructed((element) => ({
    triggerCallback: () => {
      if (element.goBack) {
        router.popState();
      } else if (element.routeHref) {
        const href = bindAttributesToString(
          element.routeHref,
          "param",
          element.attributes
        );
        router.pushState(href);
      }
    },
    routeChanged: () => ({
      isActive: urlMatchesHref(
        location.href,
        bindAttributesToString(
          element.routeHref!,
          "param",
          element.attributes,
          { preserveMissing: true }
        )
      ),
    }),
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
    }
    routeChanged();
  });
