import { Nucleus } from "../../nucleus";
import { selectRef } from "../../common";

export const EventTrigger = Nucleus({
  tag: "event-trigger",
  props: {
    inputEvent: "string",
    outputEvent: "string",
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
        outputEvent,
        targetRef,
      } = element;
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
        emit: [
          outputEvent,
          {
            bubbles: true,
            target: targetRef ? selectRef(element, targetRef) : element,
          },
        ],
      };
    },
  }))
  .onConnected(
    ({ inputEvent, handleEvent }) =>
      !inputEvent && {
        addListener: ["click", handleEvent],
      }
  )
  .onPropChanged("inputEvent", ({ inputEvent, handleEvent }, { oldValue }) => [
    { removeListener: [oldValue ?? "click", handleEvent] },
    { addListener: [inputEvent ?? "click", handleEvent] },
    { emit: ["input-event-changed"] },
    // releasePointerCapture: [2],
    // xyz: [1, 2, 3],
    // test: "1"
  ]);

// const et = EventTrigger.create();
// et.inputEvent = "click";
