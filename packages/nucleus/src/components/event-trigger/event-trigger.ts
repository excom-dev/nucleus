import { Nucleus } from "../../nucleus";
import { selectRef } from "../../common";

export const EventTrigger = Nucleus({
  tag: "event-trigger",
  props: {
    triggerEmits: "tokens",
    // used by subclasses
    triggerOn: "tokens",
    noBubbles: "boolean",
    notCancelable: "boolean",
    notComposed: "boolean",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
    // otherwise, the event will emit from event-trigger
    targetRef: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
  },
});
EventTrigger
  // @ts-ignore
  .onConstructed((element) => ({
    triggerCallback: () =>
      element.triggerEmits?.map((eventName) => ({
        emit: [
          eventName,
          {
            bubbles: !element.noBubbles,
            cancelable: !element.notCancelable,
            composed: !element.notComposed,
            target: element.targetRef
              ? selectRef(element, element.targetRef)
              : element,
          },
        ],
      })),
  }))
  // @ts-ignore
  .onConstructed((element) => ({
    handleEvent: (e) => {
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
          triggerCallback: [],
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

function matchesKeycode(element: HTMLEventTriggerElement, e: KeyboardEvent) {
  return (
    !element.keycodeFilter?.length ||
    element.keycodeFilter.includes(e.key?.toLowerCase())
  );
}

function matchesSelector(element: HTMLEventTriggerElement, e: KeyboardEvent) {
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
