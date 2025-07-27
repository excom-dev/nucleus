import { selectRef2 } from "../../common";
import { ListenerElementBase } from "../../common/element-bases/listener-element-base";

export const ScrollIntoView = ListenerElementBase.extend({
  tag: "scroll-into-view",
  props: {
    targetRef: "string",
    selectorScope: "string",
    scrollBehavior: { type: "string", defaultValue: "smooth" },
    scrollBlock: { type: "string", defaultValue: "end" },
    scrollInline: { type: "string", defaultValue: "end" },
  },
})
  .onConstructed((element) => ({
    actionHandler: () => {
      const target = (
        element.targetRef
          ? selectRef2(
              (element.selectorScope
                ? element.closest(element.selectorScope)
                : (element.getRootNode() as Document))!,
              element.targetRef
            )
          : element
      ) as HTMLElement;
      target.scrollIntoView({
        behavior: element.scrollBehavior,
        block: element.scrollBlock,
        inline: element.scrollInline,
      });
    },
  }))
  .onConnected(
    ({ triggerOn, triggerOnLifecycles }) =>
      !triggerOn?.length &&
      !triggerOnLifecycles?.length && {
        handleEvent: ["connected"],
      }
  );
