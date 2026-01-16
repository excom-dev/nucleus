import { selectOne } from "@excom-dev/common/dom";
import { ListenerElementBase } from "@excom-dev/common/element-bases/listener-element-base";
import { scrollElement } from "@excom-dev/common/scroll";
import { isNumber } from "@excom-dev/common/utils";
import { Nucleus } from "@excom-dev/nucleus";

export const ScrollIntoView = Nucleus.compose([
  ListenerElementBase,
  Nucleus({
    tag: "scroll-into-view",
    props: {
      // options
      targetRef: String,
      targetRoot: String,
      scrollAlign: {
        type: DOMTokenList,
        defaultValue: () => ["nearest", "start"],
      },
      scrollOffset: { type: DOMTokenList, defaultValue: () => ["0", "0"] },
      scrollBehavior: { type: String, defaultValue: () => "auto" },
      ifNeeded: Boolean,
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
      const target = (
        element.targetRef
          ? selectOne(element.targetRef, {
              root: element.targetRoot || undefined,
              scope: element,
            })
          : element
      ) as HTMLElement;
      requestAnimationFrame(() => {
        // wait until after next paint to scroll
        setTimeout(() => {
          const scrollInline = element.scrollAlign[0];
          const scrollBlock = element.scrollAlign[1];
          const offsetX = Number(element.scrollOffset[0]);
          const offsetY = Number(element.scrollOffset[1]);
          scrollElement(target, {
            block:
              scrollBlock && scrollBlock !== "none"
                ? (scrollBlock as ScrollLogicalPosition)
                : undefined,
            inline:
              scrollInline && scrollInline !== "none"
                ? (scrollInline as ScrollLogicalPosition)
                : undefined,
            offsetInline: isNumber(offsetX) ? offsetX : undefined,
            offsetBlock: isNumber(offsetY) ? offsetY : undefined,
            behavior: element.scrollBehavior as ScrollBehavior,
            onlyIfNeeded: element.ifNeeded,
          });
        }, 0);
      });
    },
  })
  .onConnected(
    ({ triggerOn, triggerOnLifecycle, isMoving }) =>
      !isMoving &&
      !triggerOn?.length &&
      !triggerOnLifecycle?.length && {
        handleEvent: ["connected"],
      }
  );
