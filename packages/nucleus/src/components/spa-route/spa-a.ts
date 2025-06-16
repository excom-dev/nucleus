import { ListenerElementSuperClass } from "../../common/super-classes/listener-element-super-class";
import { bindAttributesToString } from "../../common";
import { router } from "./router";
import { urlMatchesHref } from "./utils";

export const SpaA = ListenerElementSuperClass.extend({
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
