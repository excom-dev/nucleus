import { Nucleus } from "@excom-dev/nucleus";
import { debounce } from "throttle-debounce";

/**
 * Composition base that wires event and lifecycle listening. Subclasses implement `actionHandler`. Used by `<spa-a>`, `<event-handler>`, and similar interactive elements.
 *
 * @summary Declarative event / lifecycle listening for Nucleus elements.
 */
export const ListenableElement = Nucleus({
  tag: "noop-tag",
  props: {
    /**
     * @option
     * Space-separated event names to listen for. Defaults to `click` when unset (and no lifecycle list is set).
     * @values <EventName>…
     */
    listenFor: DOMTokenList,
    /**
     * @option
     * Space-separated element lifecycles to handle.
     * @values connected | disconnected | adopted
     */
    listenForLifecycle: DOMTokenList,
    /**
     * @option
     * Handle each distinct event name / lifecycle at most once.
     */
    listenOnce: Boolean,
    /**
     * @option
     * Only handle events whose `event.target` matches this CSS selector.
     * @values <CSS Selector>
     */
    selectorFilter: String,
    /**
     * @option
     * Space-separated `KeyboardEvent.key` values (case-insensitive) that must match.
     * @values <key>…
     */
    keycodeFilter: DOMTokenList,
    /**
     * @option
     * Only handle when `location.pathname` is one of these values — route-aware behaviors without a separate router element.
     * @values <pathname>…
     */
    pathnameFilter: DOMTokenList,
    /**
     * @option
     * Call `preventDefault()` on matched events (ignored for lifecycles).
     */
    preventDefault: Boolean,
    /**
     * @option
     * Call `stopPropagation()` on matched events (ignored for lifecycles).
     */
    stopPropagation: Boolean,
    /**
     * @option
     * Vibrate on handle (`navigator.vibrate`). Empty / `0` uses a 20ms pulse.
     * @default 20 (when attribute is present with no value)
     */
    vibrateMs: Number,
    /**
     * @option
     * Delay handling by this many milliseconds.
     */
    delayMs: Number,
    /**
     * @option
     * With `delay-ms`, coalesce bursts into one trailing call (debounce).
     */
    isDebounced: Boolean,
    // Subclass hooks; not surfaced as attributes (the analyzer skips
    // Function-typed props).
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
