import { Nucleus } from "../../nucleus";
import { selectRef } from "../../common";

export const EventTrigger = Nucleus({
  tag: "event-trigger",
  props: {
    triggerOn: "tokens",
    triggerEmits: "tokens",
    keycodeFilter: "tokens",
    // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
    // otherwise, the event will emit from event-trigger
    targetRef: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
  },
})
  .onConstructed((element) => ({
    handleEvent: (e) => {
      const {
        preventDefault,
        stopPropagation,
        vibrateMs,
        triggerEmits,
        targetRef,
      } = element;
      if (
        !element.keycodeFilter?.length ||
        element.keycodeFilter.includes(e.key?.toLowerCase())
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
        return triggerEmits.map((eventName) => ({
          emit: [
            eventName,
            {
              bubbles: true,
              target: targetRef ? selectRef(element, targetRef) : element,
            },
          ],
        }));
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

// const et = EventTrigger.create();
// et.triggerOn = "click";
