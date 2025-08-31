import { selectRef2 } from "../../common";
import { ListenerElementBase } from "../../common/element-bases/listener-element-base";
import { Nucleus } from "../../nucleus";

export const ScrollIntoView = Nucleus.compose([
  ListenerElementBase,
  Nucleus({
    tag: "scroll-into-view",
    props: {
      // options
      targetRef: String,
      selectorScope: String,
      scrollBehavior: { type: String, defaultValue: () => "smooth" },
      scrollBlock: { type: String, defaultValue: () => "end" },
      scrollInline: { type: String, defaultValue: () => "end" },
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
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
      requestAnimationFrame(() => {
        // wait until after next paint to scroll
        setTimeout(() => {
          target.scrollIntoView({
            behavior: element.scrollBehavior as ScrollBehavior,
            block: element.scrollBlock as ScrollLogicalPosition,
            inline: element.scrollInline as ScrollLogicalPosition,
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
