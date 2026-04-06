import { Nucleus } from "@excom-dev/nucleus";
import { debounce } from "throttle-debounce";

export const ListenableElement = Nucleus({
  tag: "noop-tag",
  props: {
    // options
    // used by subclasses
    listenFor: DOMTokenList,
    listenForLifecycle: DOMTokenList,
    listenOnce: Boolean,
    selectorFilter: String,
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
    // private state
    _lifecycleTracker: {
      type: Array<"connected" | "disconnected" | "adopted">,
      defaultValue: () => [] as Array<"connected" | "disconnected" | "adopted">,
    },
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
        // it will default to 20, since NucleusCore processes [vibrate=""] as 0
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
    shouldLifecycleOnce: (
      { listenForLifecycle, listenOnce, _lifecycleTracker },
      lc: "connected" | "adopted" | "disconnected"
    ) => {
      const willRun =
        listenForLifecycle?.includes(lc) &&
        (!listenOnce || !_lifecycleTracker.includes(lc));
      return [
        willRun && {
          // track that the lifecycle has been run once
          _lifecycleTracker: [..._lifecycleTracker, lc],
        },
        {
          returns: willRun,
        },
      ];
    },
  })
  .onConnected(
    ({ isMoving, shouldLifecycleOnce }) =>
      !isMoving &&
      shouldLifecycleOnce("connected") && { handleEvent: ["connected"] }
  )
  .onAdopted(
    ({ shouldLifecycleOnce }) =>
      shouldLifecycleOnce("adopted") && { handleEvent: ["adopted"] }
  )
  .onDisconnected(
    ({ isMoving, shouldLifecycleOnce }) =>
      !isMoving &&
      // dispatching when element is not connected seems... not very useful?
      shouldLifecycleOnce("disconnected") && { handleEvent: ["disconnected"] }
  )
  .onPropChanged(
    "listenFor",
    ({ listenFor, handleEvent, listenOnce }, previous) => [
      {
        removeListeners: previous?.listenFor?.length
          ? previous.listenFor.map((k) => [k, handleEvent])
          : [["click", handleEvent]],
      },
      {
        addListeners: listenFor?.length
          ? listenFor.map((k) => [
              k,
              handleEvent,
              listenOnce ? { once: true } : undefined,
            ])
          : [["click", handleEvent, listenOnce ? { once: true } : undefined]],
      },
    ]
  )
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
    !element.selectorFilter ||
    (e.target as HTMLElement).matches(element.selectorFilter)
  );
}

function matchesPathname(element: any) {
  return (
    !element.pathnameFilter?.length ||
    element.pathnameFilter.includes(location.pathname)
  );
}
