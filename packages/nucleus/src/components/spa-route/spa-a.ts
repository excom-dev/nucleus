import { ListenerElementBase } from "../../common/element-bases/listener-element-base";
import { bindParamsToString } from "../../common";
import { router } from "./router";
import { urlMatchesHref } from "./utils";

export const SpaA = ListenerElementBase.extend({
  tag: "spa-a",
  props: {
    routeHref: "string",
    isActive: "boolean",
    routeChanged: "effector",
    goBack: "boolean",
    matchNested: "boolean",
  },
})
  .onConstructed((element) => ({
    triggerCallback: () => {
      if (element.goBack) {
        router.popState();
      } else if (element.routeHref) {
        const href = bindParamsToString(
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
        bindParamsToString(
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
