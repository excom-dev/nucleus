import { Nucleus } from "../../nucleus";
import { debounce } from "throttle-debounce";

export const ListenerElementBase = Nucleus({
  tag: "noop-tag",
  props: {
    // used by subclasses
    triggerOn: "tokens",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    delayMs: "number",
    isDebounced: "boolean",
    triggerCallback: "effector",
    debouncedTriggerCallback: "object",
  },
});
ListenerElementBase.onConstructed((element) => ({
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
      if (typeof element.delayMs === "number") {
        if (element.debouncedTriggerCallback) {
          element.debouncedTriggerCallback(e);
        } else {
          setTimeout(() => element.triggerCallback(e), element.delayMs);
        }
      } else {
        element.triggerCallback(e);
      }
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
  ])
  .onPropChanged("isDebounced", ({ isDebounced, delayMs, triggerCallback }) => {
    return {
      debouncedTriggerCallback: isDebounced
        ? debounce(delayMs || 10, triggerCallback)
        : null,
    };
  });

type Element = (typeof ListenerElementBase)["Element"];
function matchesKeycode(element: Element, e: Event) {
  return (
    !element.keycodeFilter?.length ||
    element.keycodeFilter.includes((e as KeyboardEvent).key?.toLowerCase())
  );
}

function matchesSelector(element: Element, e: Event) {
  return (
    !element.selectorFilter?.length ||
    element.selectorFilter.some((s) => (e.target as HTMLElement).matches(s))
  );
}

function matchesPathname(element: Element) {
  return (
    !element.pathnameFilter?.length ||
    element.pathnameFilter.includes(location.pathname)
  );
}
