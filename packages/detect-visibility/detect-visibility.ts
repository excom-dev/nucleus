import { KitLogger } from "@excom/kit-logger";
import { selectOne } from "@excom/kit-utils";
import { ConstructorType, Neutron, TEvent, TokenList } from "@excom/neutron";

export interface DetectVisibilityProvision {
  isIntersecting: boolean;
  intersectionRatio: number;
  time: number;
}

export type DetectVisibilityChangedEvent = TEvent & {
  type: "detect-visibility-changed";
  detail: DetectVisibilityProvision;
};

/** Valid `observe-threshold` entries: finite numbers from 0 to 1. */
const toThresholds = (tokens?: string[] | null) => {
  const numbers = (tokens ?? [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 1);
  return numbers.length ? numbers : [0];
};

/**
 * Tells you when something is on screen, so CSS and Quark can react to
 * scroll position: reveal-on-scroll animations, scroll-spy navigation,
 * "ad / video in view" tracking, lazy start / pause. Wrap the content to
 * watch; no styling needed.
 *
 * @summary Live on-screen state reflected as `is-visible`.
 *
 * @example
 * <detect-visibility observe-once>
 *   <section>Fades in once seen</section>
 * </detect-visibility>
 * <!-- detect-visibility[is-visible] ... -->
 *
 * @fires detect-visibility-changed - Dispatched whenever `is-visible`
 *   changes. The first report fires it only when already visible.
 *   `event.detail` is the `.provision` payload.
 * @type DetectVisibilityChangedEvent
 */
export const DetectVisibility = Neutron({
  tag: "detect-visibility",
  props: {
    // options
    /**
     * @option
     * Element to watch. Unset watches the first element child, or this
     * element when it has none. Resolved each time observing (re)starts:
     * on connect and when an option changes.
     * @values <CSS Selector>
     */
    targetRef: String,
    /**
     * @option
     * Scroll container to measure against. Unset uses the viewport.
     * @values <CSS Selector>
     */
    rootRef: String,
    /**
     * @option
     * Grow / shrink the root before measuring, e.g. `200px` to count
     * elements as visible shortly before they scroll in.
     * @values <length> | <percentage>
     */
    rootMargin: String,
    /**
     * @option
     * Visible fractions (`0`–`1`) at which `provision` updates, e.g.
     * `0 0.5 1`. Invalid tokens are ignored.
     * @default 0
     * @values <number>...
     */
    observeThreshold: { type: TokenList, defaultValue: () => ["0"] },
    /**
     * @option
     * Stop observing after the first time it is visible. Useful for
     * reveal-on-scroll and one-time "seen" tracking.
     */
    observeOnce: Boolean,
    // state
    /**
     * @state
     * Present while the target intersects the root.
     */
    isVisible: Boolean,
    /**
     * @state
     * Present once the target has been visible at least once. Stays set.
     */
    wasVisible: Boolean,
    /**
     * @provision
     * `{ isIntersecting, intersectionRatio, time }` of the latest report;
     * `null` before the first one. Not reflected as an attribute.
     * @type DetectVisibilityProvision
     */
    provision:
      Object as unknown as ConstructorType<DetectVisibilityProvision | null>,
    // private
    _observer: Object as unknown as ConstructorType<IntersectionObserver>,
    // options the live observer was built from
    _observedWith: String,
  },
})
  .defineMethods({
    _unobserve: ({ _observer }) => {
      _observer?.disconnect();
      return { _observer: null, _observedWith: null };
    },
  })
  .defineMethods({
    // Observer callback: the newest entry is the current truth
    _handleEntries: (
      { isVisible, observeOnce },
      entries: IntersectionObserverEntry[]
    ) => {
      const entry = entries.at(-1);
      if (!entry) return;
      const { isIntersecting, intersectionRatio, time } = entry;
      const provision: DetectVisibilityProvision = {
        isIntersecting,
        intersectionRatio,
        time,
      };
      return [
        {
          isVisible: isIntersecting,
          provision,
          ...(isIntersecting && { wasVisible: true }),
        },
        isIntersecting !== !!isVisible && {
          emit: ["detect-visibility-changed", { detail: provision }],
        },
        observeOnce && isIntersecting && { _unobserve: [] },
      ].filter(Boolean);
    },
  })
  .defineMethods({
    // (Re)start observing from the current options
    _observe: (el) => {
      const {
        targetRef,
        rootRef,
        rootMargin,
        observeThreshold,
        observeOnce,
        wasVisible,
      } = el;
      // The mount batch and `onConnected` both ask; build once per options
      const key = JSON.stringify([
        targetRef,
        rootRef,
        rootMargin,
        observeThreshold,
        observeOnce,
      ]);
      if (el._observer && el._observedWith === key) return;
      el._observer?.disconnect();
      if (typeof IntersectionObserver === "undefined") {
        KitLogger.error("detect-visibility", "IntersectionObserver missing");
        return { _observer: null, _observedWith: null };
      }
      if (observeOnce && wasVisible)
        return { _observer: null, _observedWith: null };
      const target = (
        targetRef
          ? selectOne(targetRef, { scope: el })
          : (el.firstElementChild ?? el)
      ) as Element | null;
      if (!target) return { _observer: null, _observedWith: null };
      const observer = new IntersectionObserver(el._handleEntries, {
        root: rootRef ? selectOne(rootRef, { scope: el }) : null,
        rootMargin: rootMargin || undefined,
        threshold: toThresholds(observeThreshold),
      });
      observer.observe(target);
      return { _observer: observer, _observedWith: key };
    },
  })
  .onEffect(
    ["targetRef", "rootRef", "rootMargin", "observeThreshold", "observeOnce"],
    // Before the first connect there is nothing to restart
    ({ isConnected }) => isConnected && { _observe: [] }
  )
  .onConnected(
    // A move keeps the observer; a mount / real reconnect (re)starts it
    ({ isMoving }) => !isMoving && { _observe: [] }
  )
  .onDisconnected(({ isMoving }) => !isMoving && { _unobserve: [] });
