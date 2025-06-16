import { selectRef2 } from "../../common";
import { ListenerElementSuperClass } from "../../common/super-classes/listener-element-super-class";

export const EventTrigger = ListenerElementSuperClass.extend({
  tag: "event-trigger",
  props: {
    // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
    // otherwise, the event will emit from self
    targetRef: "string",
    triggerEmits: "tokens",
    notBubbles: "boolean",
    notCancelable: "boolean",
    notComposed: "boolean",
    selectorScope: "string",
  },
}).onConstructed((element) => ({
  triggerCallback: (e: Event) =>
    element.triggerEmits?.map((eventName) => ({
      emit: [
        eventName,
        {
          bubbles: !element.notBubbles,
          cancelable: !element.notCancelable,
          composed: !element.notComposed,
          detail: {
            srcEvent: e,
            eventTriggerElement: element,
          },
          target: (element.targetRef
            ? selectRef2(
                element.selectorScope
                  ? element.closest(element.selectorScope)
                  : (element.getRootNode() as Document),
                element.targetRef
              )
            : element) as HTMLElement,
        },
      ],
    })),
}));
