import { Nucleus } from "../../nucleus";
import { debounce } from "throttle-debounce";

export const ListenerElementBase = Nucleus({
  tag: "noop-tag",
  props: {
    // used by subclasses
    triggerOn: "tokens",
    triggerOnLifecycles: "tokens",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    delayMs: "number",
    isDebounced: "boolean",
    actionHandler: "effector",
    debouncedActionHandler: "object",
  },
});
ListenerElementBase.onConstructed((element) => ({
  handleEvent: (e: Event | "connected" | "disconnected" | "adopted") => {
    const { preventDefault, stopPropagation, vibrateMs } = element;
    const isLifecycle = typeof e === "string";
    if (
      isLifecycle ||
      (matchesKeycode(element, e) &&
        matchesSelector(element, e) &&
        matchesPathname(element))
    ) {
      if (!isLifecycle && preventDefault) {
        e.preventDefault();
      }
      if (!isLifecycle && stopPropagation) {
        e.stopPropagation();
      }
      // Used as both boolean and number. If attr is used as boolean,
      // it will default to 20, since NucleusCore processes [vibrate=""] as 0.
      if (typeof vibrateMs === "number") {
        navigator.vibrate?.(vibrateMs || 20);
      }
      if (typeof element.delayMs === "number") {
        if (element.debouncedActionHandler) {
          element.debouncedActionHandler(e);
        } else {
          setTimeout(() => element.actionHandler(e), element.delayMs);
        }
      } else {
        element.actionHandler(e);
      }
    }
  },
}))
  .onConnected(({ triggerOn, handleEvent, triggerOnLifecycles }) => [
    !triggerOn.length && {
      addListener: ["click", handleEvent],
    },
    triggerOnLifecycles?.includes("connected") && {
      handleEvent: ["connected"],
    },
  ])
  .onAdopted(
    ({ triggerOnLifecycles }) =>
      triggerOnLifecycles?.includes("adopted") && {
        handleEvent: ["adopted"],
      }
  )
  .onDisconnected(
    ({ triggerOnLifecycles }) =>
      // dispatching when element is not connected seems... not very useful?
      triggerOnLifecycles?.includes("disconnected") && {
        handleEvent: ["disconnected"],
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
  .onPropChanged("isDebounced", ({ isDebounced, delayMs, actionHandler }) => {
    return {
      debouncedActionHandler: isDebounced
        ? debounce(delayMs || 10, actionHandler)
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
