import { selectOne } from "../kit-utils/dom";
import { _matchesKey } from "../kit-utils/key-filter";
import { _parseListenFor } from "../kit-utils/listen-for";
import { KitLogger } from "@excom/kit-logger";
import { Neutron, TokenList } from "@excom/neutron";
import { debounce } from "throttle-debounce";

/**
 * Composition base that wires event and lifecycle listening. Subclasses implement `actionHandler`. Used by `<spa-a>`, `<event-handler>`, and similar interactive elements.
 *
 * @summary Declarative event / lifecycle listening for Neutron elements.
 */
export const ListenableElement = Neutron({
  tag: "noop-tag",
  props: {
    /**
     * @option
     * Listen on another element / `window` / `document` — e.g. Escape to
     * dismiss a dialog from a global `keydown`. Defaults to `:scope`. Used
     * with `listen-for` events. Not compatible with `lifecycle:` tokens. The
     * selector MUST resolve when `host-ref` is set — it will not wait for a
     * match to appear.
     * @values <CSS Selector> | window | document | html | body | head
     */
    hostRef: String,
    /**
     * @option
     * Space-separated event names and element lifecycles to handle. A
     * `lifecycle:` prefix names a lifecycle: `submit lifecycle:connected`.
     * Defaults to `click` when empty; a list of only lifecycles adds no `click`.
     * @values <EventName>… | lifecycle:connected | lifecycle:disconnected | lifecycle:adopted
     */
    listenFor: TokenList,
    /**
     * @option
     * Handle each distinct event name / lifecycle at most once.
     */
    listenOnce: Boolean,
    // TODO support :scope in the selector below
    /**
     * @option
     * Only handle events whose `event.target` matches this CSS selector. Does not support `:scope` in the selector.
     * @values <CSS Selector>
     */
    selectorFilter: String,
    /**
     * @option
     * Space-separated key filters (OR). Join modifiers with `+` (AND, any
     * order): `shift+k tab` → Shift+K or Tab. Modifiers: `shift`, `alt`,
     * `ctrl`/`control`, `meta`/`cmd`. Name the space bar `space` /
     * `spacebar` and the plus key `plus` (`shift+space`). Case-insensitive.
     * @values <key|mod+key>…
     */
    keycodeFilter: TokenList,
    /**
     * @option
     * Only handle when `location.pathname` is one of these values — route-aware behaviors without a separate router element.
     * @values <pathname>…
     */
    pathnameFilter: TokenList,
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
     * Call `stopImmediatePropagation()` on matched events (ignored for lifecycles).
     */
    stopImmediatePropagation: Boolean,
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
    // Subclass hooks, not attributes (the analyzer skips Function-typed props).
    debouncedActionHandler: Function,
    actionHandler: Function,
    // private state
    _lifecycleTracker: {
      type: Array<"connected" | "disconnected" | "adopted">,
      defaultValue: () => [] as Array<"connected" | "disconnected" | "adopted">,
    },
    _hostElement: {
      // EventTarget (not Element) so `window` / `document` are allowed.
      type: EventTarget,
      store: "weak",
      notify: "prop",
    },
  },
})
  .defineMethods({
    handleEvent: (
      element,
      e: Event | "connected" | "disconnected" | "adopted"
    ) => {
      const {
        preventDefault,
        stopPropagation,
        stopImmediatePropagation,
        vibrateMs,
      } = element;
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
        if (!isLifecycle && stopImmediatePropagation) {
          e.stopImmediatePropagation();
        }
        // Boolean or number. A boolean attr (`vibrate=""`) is 0, so default to 20.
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
      { listenFor, listenOnce, _lifecycleTracker },
      lc: "connected" | "adopted" | "disconnected"
    ) => {
      const willRun =
        _parseListenFor(listenFor).lifecycles.includes(lc) &&
        (!listenOnce || !_lifecycleTracker.includes(lc));
      return [
        willRun && {
          // Mark this lifecycle as already run (`listen-once`)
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
      // Don't dispatch after disconnect; the element is gone.
      shouldLifecycleOnce("disconnected") && { handleEvent: ["disconnected"] }
  )
  .onPropChanged("hostRef", (element) => {
    if (!element.hostRef) return { _hostElement: null };
    const hostElement = selectOne(element.hostRef, {
      scope: element,
      enableRootRefs: true,
    });
    if (!hostElement)
      throw new Error(`Host element not found for ${element.hostRef}`);
    return { _hostElement: hostElement };
  })
  .onPropChanged(["_hostElement", "listenFor"], (element, previous) => {
    const { _hostElement, listenFor, handleEvent, listenOnce } = element;
    warnUnknown(element, listenFor);
    // `previous` only has changed props; fall back to current values.
    const removeHost =
      previous && "_hostElement" in previous
        ? previous._hostElement
        : _hostElement;
    const removeArgs = removeHost ? { target: removeHost } : {};
    const addArgs = _hostElement ? { target: _hostElement } : {};
    const prevEvents = eventsOf(
      previous && "listenFor" in previous ? previous.listenFor : listenFor
    );
    const nextEvents = eventsOf(listenFor);
    return [
      {
        removeListeners: prevEvents.map((k) => [k, handleEvent, removeArgs]),
      },
      {
        addListeners: nextEvents.map((k) => [
          k,
          handleEvent,
          listenOnce ? { once: true, ...addArgs } : addArgs,
        ]),
      },
    ];
  })
  .onPropChanged("isDebounced", ({ isDebounced, delayMs, actionHandler }) => {
    return {
      debouncedActionHandler: isDebounced
        ? debounce(delayMs || 10, actionHandler)
        : null,
    };
  });

const warnedUnknownLifecycle = new WeakSet<Element>();

function warnUnknown(element: any, listenFor: string[] | null | undefined) {
  const { unknown } = _parseListenFor(listenFor);
  if (!unknown.length || warnedUnknownLifecycle.has(element)) return;
  warnedUnknownLifecycle.add(element);
  KitLogger.warn(
    `<${element.localName}> listen-for names no such lifecycle: ${unknown.join(" ")} (use lifecycle:connected | lifecycle:disconnected | lifecycle:adopted)`
  );
}

/** Event names to bind: `click` when the list is empty, none for lifecycles only. */
function eventsOf(listenFor: string[] | null | undefined) {
  return listenFor?.length ? _parseListenFor(listenFor).events : ["click"];
}

const warnedBlankKeycode = new WeakSet<Element>();

function matchesKeycode(element: any, e: Event) {
  if (element.keycodeFilter?.length) {
    return _matchesKey(element.keycodeFilter, e);
  }
  // `keycode-filter=" "` meant the space bar, not "no filter"
  const raw = element.getAttribute("keycode-filter");
  if (!raw || raw.trim()) return true;
  if (!warnedBlankKeycode.has(element)) {
    warnedBlankKeycode.add(element);
    KitLogger.warn(
      `<${element.localName}> keycode-filter names no key, so none matches — write "space" for the space bar`
    );
  }
  return false;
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
