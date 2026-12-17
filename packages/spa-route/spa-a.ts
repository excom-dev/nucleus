import { urlMatchesHref } from "./src/utils";
import { KitLogger } from "@excom/kit-logger";
import { KitRoute, kitRouter } from "@excom/kit-router";
import { ListenableElement } from "@excom/listenable-element";
import { ConstructorType, Neutron, TokenList } from "@excom/neutron";
import { RoutableElement } from "@excom/routable-element";

/**
 * Same-origin `href` as path + query + hash; `null` otherwise, and for an
 * in-page `#fragment` link (the browser's own).
 */
const toPath = (anchor?: HTMLAnchorElement | null) => {
  const href = anchor?.getAttribute("href");
  if (
    href == null ||
    href.startsWith("#") ||
    !URL.canParse(href, document.baseURI)
  ) {
    return null;
  }
  const { origin, pathname, search, hash } = new URL(href, document.baseURI);
  return origin === location.origin ? pathname + search + hash : null;
};

/**
 * The anchor's path as a KitRoute key that matches literally: regex syntax
 * escaped, `:` / `*` hex-escaped so they are no placeholder / wildcard
 * (`/c++`, `/a:b`). A string key keeps the router's trailing-slash handling.
 */
const toLiteralKey = (path: string) =>
  new URL(path, location.origin).pathname
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/[:*]/g, (char) => `\\x${char.charCodeAt(0).toString(16)}`);

/** The link: an `<a>` child. */
const findAnchor = (el: Element) =>
  Array.from(el.children).find(
    (child): child is HTMLAnchorElement => child instanceof HTMLAnchorElement
  ) ?? null;

/**
 * A plain primary click the browser would follow in this tab. A synthetic
 * `click` (no `button`, e.g. Quark `@dispatch click` for Space on a
 * `role="button"` link) counts as primary.
 */
const isPlainClick = (e: Event, anchor: HTMLAnchorElement) => {
  const { button, ctrlKey, metaKey, shiftKey, altKey } = e as MouseEvent;
  return (
    !button &&
    !(ctrlKey || metaKey || shiftKey || altKey) &&
    !e.defaultPrevented &&
    anchor.contains(e.target as Node) &&
    !anchor.hasAttribute("download") &&
    ["", "_self"].includes(anchor.target.toLowerCase())
  );
};

/**
 * SPA link — wrap an `<a href>` and plain clicks navigate without a full page reload, while the anchor keeps focus, keyboard, screen-reader semantics, middle-click and "open in new tab". `is-active` / `was-active` reflect match state for CSS (nav highlighting, card-expansion exits, etc.); the active anchor gets `aria-current="page"`.
 *
 * Without an `<a>` child, `spa-a` is a redirect on an event: a `listen-for` trigger navigates to `route-href` (form success, Escape to go back).
 *
 * @summary Declarative SPA link with active-state styling.
 *
 * @child ?a - The link. A plain click navigates in place; ctrl / cmd /
 *   shift / middle-click, `target="_blank"`, `download`, in-page
 *   `#fragment` and other-origin links stay the browser's. Gets
 *   `aria-current="page"` while active, unless it carries your own
 *   `aria-current` (such as `"step"`).
 *
 * @example
 * <spa-a><a href="/pricing">Pricing</a></spa-a>
 *
 * @example
 * <spa-a route-action="replace"><a href="/login">Sign in</a></spa-a>
 *
 * @example
 * <spa-a route-href="/bag/checkout/payment" listen-for="provider-fetch-success">
 *   <provider-fetch listen-for="submit">…</provider-fetch>
 * </spa-a>
 */
export const SpaA = Neutron.compose([
  ListenableElement,
  RoutableElement,
  Neutron({
    tag: "spa-a",
    props: {
      /**
       * @option
       * Path `is-active` matches instead of the anchor's `href`, such as a section (`/users` with `match-nested`) for a link to `/users/42`. Relative paths resolve against `<base>`. Without an `<a>` child, also the destination of `listen-for` triggers.
       * @values <path>
       */
      routeHref: String,
      /**
       * @option
       * Navigation mode. `back` / `forward` walk in-app history only: with none to walk, the link pushes its destination.
       * @default push
       * @values push | replace | back | forward
       */
      routeAction: String,
      /**
       * @option
       * Sets `document.title` after navigation.
       */
      documentTitle: String,
      /**
       * @option
       * Space-separated View Transition types for this navigation (CSS View Transitions API). Useful for shared-element morphs like card expansion.
       * @values <token>…
       */
      transitionTypes: TokenList,
      /**
       * @option
       * Require the URL hash to match when setting `is-active`.
       */
      matchHash: Boolean,
      /**
       * @state
       * Current URL matches the link. Style with `spa-a[is-active] > a`.
       */
      isActive: Boolean,
      /**
       * @state
       * Previous URL matched the link. Style outgoing links / card-expansion exits with `spa-a[was-active] > a`.
       */
      wasActive: Boolean,
      routeInstance: KitRoute,
      _anchor: { type: HTMLAnchorElement, store: "weak" },
      // The anchor's same-origin path: the default match pattern
      _anchorPath: String,
      // Follows the anchor's `href` and a replaced anchor (Quark `content:`)
      _observer: Object as unknown as ConstructorType<MutationObserver>,
    },
  }),
])
  .defineMethods({
    _readAnchor: (el) => {
      const anchor = findAnchor(el);
      return { _anchor: anchor, _anchorPath: toPath(anchor) };
    },
    _navigate: (el) => {
      const { routeAction, routeHref, documentTitle, transitionTypes } = el;
      // Read live: the parser may append the anchor after connect
      const anchor = findAnchor(el);
      const url = anchor ? toPath(anchor) : routeHref;
      if (routeAction === "back" && kitRouter.canGoBack()) {
        kitRouter.back();
      } else if (routeAction === "forward" && kitRouter.canGoForward()) {
        kitRouter.forward();
      } else if (url) {
        // Also the fallback when back / forward has no history to walk
        kitRouter[routeAction === "replace" ? "replaceState" : "pushState"]({
          url,
          title: documentTitle ?? undefined,
          ttypes: transitionTypes ?? undefined,
        });
      } else {
        KitLogger.error(
          "spa-a",
          routeAction === "back"
            ? "Cannot go back"
            : routeAction === "forward"
              ? "Cannot go forward"
              : "Nothing to navigate to"
        );
      }
    },
    routeChanged: (
      { routeHref, matchHash, matchNested, _anchorPath },
      { move, previous, next }
    ) => {
      const pattern = routeHref || _anchorPath;
      const opts = { ignoreHash: !matchHash, nested: matchNested };
      const matches = (url: string) =>
        !!pattern && urlMatchesHref(url, pattern, opts);
      return {
        isActive: matches(location.href),
        wasActive:
          // Entry left: `next` on back, `previous` on push / forward.
          // Replace: `previous` is the entry before the replaced one.
          move === "back" && next?.url
            ? matches(next.url)
            : ["forward", "push", "replace"].includes(move!) && previous?.url
              ? matches(previous.url)
              : false,
      };
    },
  })
  .defineMethods({
    // A click inside the anchor is `.onEvent("click")`'s; the default click
    // listener (no `listen-for`) never navigates: no anchor, no link
    actionHandler: (el, e: Event | string) => {
      const isOwnClick =
        typeof e !== "string" &&
        e.type === "click" &&
        (!el.listenFor?.length || !!findAnchor(el)?.contains(e.target as Node));
      return !isOwnClick && { _navigate: [] };
    },
    // The one writer of `routeInstance` (RoutableElement's own registration
    // is detached below): `route-href` / `route-regex` as patterns, else the
    // anchor's path literally
    _register: ({
      routeHref,
      routeRegex,
      matchNested,
      _anchorPath,
      routeChanged,
      isMounted,
    }) => {
      const key = !isMounted
        ? null
        : routeHref ||
          (routeRegex
            ? new RegExp(routeRegex)
            : _anchorPath && toLiteralKey(_anchorPath));
      return {
        routeInstance: key
          ? new KitRoute(key, routeChanged, { matchNested })
          : null,
        ...(!key && { isActive: false }),
      };
    },
  })
  .onEvent("click", (el, e) => {
    const anchor = findAnchor(el);
    if (anchor && toPath(anchor) && isPlainClick(e, anchor)) {
      e.preventDefault();
      return { _navigate: [] };
    }
  })
  .onConnected((el) => {
    if (el.isMoving) return;
    el._observer?.disconnect();
    const observer = new MutationObserver(el._readAnchor);
    observer.observe(el, {
      childList: true,
      subtree: true,
      attributeFilter: ["href"],
    });
    return [
      { _observer: observer },
      { _readAnchor: [] },
      // First mount registers through `onPropChanged`
      el.wasMounted && { _register: [] },
    ];
  })
  .onDisconnected(({ isMoving, _observer }) => {
    if (isMoving) return;
    _observer?.disconnect();
    return { _observer: null, routeInstance: null };
  })
  .onPropChanged(
    ["routeHref", "routeRegex", "matchNested", "_anchorPath"],
    () => ({ _register: [] })
  )
  .onPropChanged(["isActive", "_anchor"], ({ isActive, _anchor }, previous) => {
    // Only `page` is ours: an author's `aria-current="step"` stays
    const isOurs = (anchor?: Element | null) =>
      !!anchor && (anchor.getAttribute("aria-current") ?? "page") === "page";
    const outgoing = previous?._anchor;
    if (outgoing && outgoing !== _anchor && isOurs(outgoing)) {
      outgoing.removeAttribute("aria-current");
    }
    return (
      isOurs(_anchor) && {
        _anchor: isActive
          ? { setAttribute: ["aria-current", "page"] }
          : { removeAttribute: ["aria-current"] },
      }
    );
  });

// RoutableElement registers from `route-href` alone; `_register` owns it here
const routable = RoutableElement.builtConfig.lifecycles;
const routeProps = ["routeHref", "routeRegex", "matchNested"] as const;
SpaA.offConnected(routable.connected[0][1])
  .offDisconnected(routable.disconnected[0][1])
  .offPropChanged(
    routeProps as unknown as "routeHref",
    routable.propChanged.find(([names]) => names.includes("routeHref"))![1]
  );
