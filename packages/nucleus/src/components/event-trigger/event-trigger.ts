import { Nucleus } from "../../nucleus";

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
    vibrate: "number",
    // handleEvent: {
    //   type: "function",
    //   defaultValue: ({ currentTarget }) => ({
    //     emit: [currentTarget.outputEvent],
    //   }),
    // },
  },
})
  .onConnected(
    ({ inputEvent }) =>
      // @ts-ignore
      !inputEvent && {
        addListener: ["click", handleEvent],
      }
  )
  .onPropChanged("inputEvent", ({ inputEvent }, { oldValue }) => ({
    // @ts-ignore
    removeListener: [oldValue ?? "click", handleEvent],
    // @ts-ignore
    addListener: [inputEvent ?? "click", handleEvent],
    // releasePointerCapture: [2],
    // emit: ["input-event-changed"],
    // xyz: [1, 2, 3],
    // test: "1"
  }));

function handleEvent(e) {
  const { currentTarget } = e;
  if (currentTarget.preventDefault) {
    e.preventDefault();
  }
  if (currentTarget.stopPropagation) {
    e.stopPropagation();
  }
  // Used as both boolean and number. If attr is used as boolean,
  // it will default to 20, since NucleusCore processes [vibrate=""] as 0.
  if (typeof currentTarget.vibrate === "number") {
    navigator.vibrate?.(currentTarget.vibrate || 20);
  }
  return {
    emit: [
      currentTarget.outputEvent,
      {
        bubbles: true,
        target: currentTarget.targetRef
          ? document.querySelector(currentTarget.targetRef)
          : null,
      },
    ],
  };
}

// const et = EventTrigger.create();
// et.inputEvent = "click";
