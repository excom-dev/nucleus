import { Nucleus } from "@excom-dev/nucleus";
import { debounce } from "throttle-debounce";

/**
 * Composition base that wires up event and lifecycle listening. Not a
 * registered element on its own (tag is intentionally `noop-tag`) —
 * compose it via `Nucleus.compose([ListenableElement, ...])` and the
 * consumer element inherits every attribute declared below.
 *
 * @summary Composition base that listens for DOM events and lifecycle callbacks.
 */
export const ListenableElement = Nucleus({
  tag: "noop-tag",
  props: {
    /**
     * @option
     * Space-separated list of event names to listen for on the element.
     * Defaults to `click` when unset.
     */
    listenFor: DOMTokenList,
    /**
     * @option
     * Space-separated list of lifecycle names to listen for. Valid values
     * are `connected`, `disconnected`, and `adopted`.
     */
    listenForLifecycle: DOMTokenList,
    /**
     * @option
     * When set, every distinct event name in `listen-for` and every
     * lifecycle in `listen-for-lifecycle` are only handled once.
     * Subsequent occurrences are silently dropped.
     */
    listenOnce: Boolean,
    /**
     * @option
     * CSS selector used to filter events by `event.target`. Only events
     * whose target matches will be handled.
     */
    selectorFilter: String,
    /**
     * @option
     * Space-separated list of keyboard keys (case-insensitive) that
     * `KeyboardEvent`s must match to be handled. Compared
     * against `event.key.toLowerCase()`. Empty or unset disables the
     * filter.
     */
    keycodeFilter: DOMTokenList,
    /**
     * @option
     * Space-separated list of `location.pathname` values that must
     * include the current URL for to be handled. Empty or unset
     * disables the filter — useful for route-aware behaviors without
     * adding extra route components.
     */
    pathnameFilter: DOMTokenList,
    /**
     * @option
     * Calls `preventDefault()` on every matched event. Lifecycle events ignore this flag.
     */
    preventDefault: Boolean,
    /**
     * @option
     * Calls `stopPropagation()` on every matched event. Lifecycle events ignore this flag.
     */
    stopPropagation: Boolean,
    /**
     * @option
     * If set, calls `navigator.vibrate(vibrateMs)` whenever the element handles a matched event.
     * A value of `0` (e.g. `vibrate-ms=""`) is treated as the default 20ms pulse.
     */
    vibrateMs: Number,
    /**
     * @option
     * Delays handling of matched events by this many milliseconds.
     */
    delayMs: Number,
    /**
     * @option
     * When set together with `delay-ms`, coalesces a burst of events
     * into a single trailing call after the delay elapses with no further events.
     * Equivalent to a standard debounce.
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
