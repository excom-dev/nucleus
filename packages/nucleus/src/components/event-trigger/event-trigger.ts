import { Nucleus } from "../../nucleus";
import { selectRef2 } from "../../common";

export const EventTrigger = Nucleus({
  tag: "event-trigger",
  props: {
    triggerEmits: "tokens",
    // used by subclasses
    triggerOn: "tokens",
    notBubbles: "boolean",
    notCancelable: "boolean",
    notComposed: "boolean",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
    // otherwise, the event will emit from event-trigger
    targetRef: "string",
    selectorScope: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
  },
});
EventTrigger.onConstructed((element) => ({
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
}))
  .onConstructed((element) => ({
    handleEvent: (e: Event) => {
      const { preventDefault, stopPropagation, vibrateMs } = element;
      if (
        matchesKeycode(element, e) &&
        matchesSelector(element, e) &&
        matchesPathname(element)
      ) {
        if (preventDefault) {
          e.preventDefault();
        }
        if (stopPropagation) {
          e.stopPropagation();
        }
        // Used as both boolean and number. If attr is used as boolean,
        // it will default to 20, since NucleusCore processes [vibrate=""] as 0.
        if (typeof vibrateMs === "number") {
          navigator.vibrate?.(vibrateMs || 20);
        }

        return {
          triggerCallback: [e],
        };
      }
    },
  }))
  .onConnected(
    ({ triggerOn, handleEvent }) =>
      !triggerOn.length && {
        addListener: ["click", handleEvent],
      }
  )
  .onPropChanged("triggerOn", ({ triggerOn, handleEvent }, { oldValue }) => [
    {
      removeListeners: oldValue?.length
        ? oldValue.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
    {
      addListeners: triggerOn.length
        ? triggerOn.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
    // releasePointerCapture: [2],
    // xyz: [1, 2, 3],
    // test: "1"
  ]);

function matchesKeycode(element: HTMLEventTriggerElement, e: Event) {
  return (
    !element.keycodeFilter?.length ||
    element.keycodeFilter.includes((e as KeyboardEvent).key?.toLowerCase())
  );
}

function matchesSelector(element: HTMLEventTriggerElement, e: Event) {
  return (
    !element.selectorFilter?.length ||
    element.selectorFilter.some((s) => (e.target as HTMLElement).matches(s))
  );
}

function matchesPathname(element: HTMLEventTriggerElement) {
  return (
    !element.pathnameFilter?.length ||
    element.pathnameFilter.includes(location.pathname)
  );
}
