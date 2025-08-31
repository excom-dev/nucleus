import { Nucleus } from "../../nucleus";
import { debounce } from "throttle-debounce";

export const ListenerElementBase = Nucleus({
  tag: "noop-tag",
  props: {
    // options
    // used by subclasses
    triggerOn: DOMTokenList,
    triggerOnLifecycle: DOMTokenList,
    selectorFilter: DOMTokenList,
    keycodeFilter: DOMTokenList,
    pathnameFilter: DOMTokenList,
    preventDefault: Boolean,
    stopPropagation: Boolean,
    vibrateMs: Number,
    delayMs: Number,
    isDebounced: Boolean,
    // defined by subclasses
    debouncedActionHandler: Function,
    actionHandler: Function,
  },
})
  .defineMethods({
    handleEvent: (
      element,
      e: Event | "connected" | "disconnected" | "adopted"
    ) => {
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
            setTimeout(() => element.actionHandler?.(e), element.delayMs);
          }
        } else {
          element.actionHandler?.(e);
        }
      }
    },
  })
  .onConnected(
    ({ triggerOnLifecycle, isMoving }) =>
      !isMoving &&
      triggerOnLifecycle?.includes("connected") && {
        handleEvent: ["connected"],
      }
  )
  .onAdopted(
    ({ triggerOnLifecycle }) =>
      triggerOnLifecycle?.includes("adopted") && {
        handleEvent: ["adopted"],
      }
  )
  .onDisconnected(
    ({ triggerOnLifecycle, isMoving }) =>
      !isMoving &&
      // dispatching when element is not connected seems... not very useful?
      triggerOnLifecycle?.includes("disconnected") && {
        handleEvent: ["disconnected"],
      }
  )
  .onPropChanged("triggerOn", ({ triggerOn, handleEvent }, previous) => [
    {
      removeListeners: previous?.triggerOn?.length
        ? previous.triggerOn.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
    {
      addListeners: triggerOn?.length
        ? triggerOn.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
  ])
  .onPropChanged("isDebounced", ({ isDebounced, delayMs, actionHandler }) => {
    return {
      debouncedActionHandler: isDebounced
        ? debounce(delayMs || 10, actionHandler)
        : null,
    };
  });

function matchesKeycode(element: any, e: Event) {
  return (
    !element.keycodeFilter?.length ||
    element.keycodeFilter.includes((e as KeyboardEvent).key?.toLowerCase())
  );
}

function matchesSelector(element: any, e: Event) {
  return (
    !element.selectorFilter?.length ||
    element.selectorFilter.some((s) => (e.target as HTMLElement).matches(s))
  );
}

function matchesPathname(element: any) {
  return (
    !element.pathnameFilter?.length ||
    element.pathnameFilter.includes(location.pathname)
  );
}
