import { ListenerElementBase } from "../../common/element-bases/listener-element-base";

export const ScrollIntoView = ListenerElementBase.extend({
  tag: "scroll-into-view",
  props: {
    scrollBehavior: { type: "string", defaultValue: "smooth" },
    scrollBlock: { type: "string", defaultValue: "nearest" },
    scrollInline: { type: "string", defaultValue: "nearest" },
    scrollDelay: "number",
  },
})
  .onConstructed((element) => ({
    actionHandler: () => {
      const _scroll = () =>
        element.scrollIntoView({
          behavior: element.scrollBehavior,
          block: element.scrollBlock,
          inline: element.scrollInline,
        });
      if (typeof element.scrollDelay === "number") {
        setTimeout(_scroll, element.scrollDelay);
      } else {
        requestAnimationFrame(_scroll);
      }
    },
  }))
  .onConnected(
    ({ triggerOn, triggerOnLifecycles }) =>
      !triggerOn?.length &&
      !triggerOnLifecycles?.length && {
        actionHandler: [],
      }
  );
