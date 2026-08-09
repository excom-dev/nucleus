import { AbortableElement } from "@excom-dev/abortable-element";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { requestIdleCb } from "@excom-dev/uikit-shims";
import {
  replaceNonTemplateChildren,
  resolveTemplateContent,
  selectOne,
} from "@excom-dev/uikit-utils";

const IFRAME_HOST_ATTR = "data-render-host";
/** Iframes waiting on `load` before their body can be used as `renderHost`. */
const pendingIframeLoads = new WeakSet<HTMLIFrameElement>();

const initTemplatePromise = async (
  element,
  opts: { forceBypassCache?: boolean } = {}
) => {
  const { templateRef, bypassCache, abortController } = element;
  // Capture this controller's signal — `doAbort` rotates a fresh controller
  // onto the element, so we must not read `element.abortController` after await.
  const { signal } = abortController;
  try {
    return await resolveTemplateContent(templateRef, {
      scope: element,
      bypassCache: bypassCache || opts.forceBypassCache,
      reqInit: { signal },
    });
  } catch (error) {
    // Preserve aborts so disconnect / reload teardown is quiet
    if (error?.name === "AbortError" || signal.aborted) {
      throw error?.name === "AbortError"
        ? error
        : Object.assign(new Error("Aborted"), { name: "AbortError" });
    }
    throw new Error(`Failed to find template: ${templateRef}`);
  }
};

export interface PromiseObject {
  promise: Promise<void>;
  resolve: (value: void) => void;
  reject: (reason?: any) => void;
}

const makePromiseObject = () => {
  const readyPromiseObject = {} as unknown as PromiseObject;
  readyPromiseObject.promise = new Promise((resolve, reject) => {
    readyPromiseObject.resolve = resolve;
    readyPromiseObject.reject = reject;
  });
  return readyPromiseObject;
};

/**
 * Composition base that resolves a `<template>` reference, fetches its
 * content (eagerly, on idle, lazily, or on demand), and renders / unrenders
 * those children into a configurable host (the element's own light DOM, an
 * attached shadow root, a child `<iframe data-render-host>`, or any
 * selector-resolved element). Not a registered element on its own (tag is
 * intentionally `noop-tag`) — compose it via
 * `Nucleus.compose([RenderableElement, ...])` and the consumer element
 * inherits every attribute, state, and event declared below.
 *
 * Subclasses only need to toggle `is-active` to drive the lifecycle:
 * setting it triggers loading (if needed) and renders the template;
 * unsetting it unrenders. Templates are resolved via
 * `resolveTemplateContent`, so `template-ref` accepts in-document selectors
 * (`":scope > template"`, the default) as well as URLs to remote
 * templates. URL responses are memoized in uikit-utils (`TEMPLATES`);
 * `did-load` reflects that a resolve succeeded so consumers can treat
 * later toggles as warm. `persist-content` is separate: it keeps the
 * live rendered tree in `_persistedTree` across unrender / render.
 *
 * The `render` and `unrender` events are dispatched as cancelable defaults:
 * listeners can `preventDefault()` to take over the actual DOM update by
 * calling `event.detail()` themselves (handy for orchestrating view
 * transitions or animations from a parent like `<spa-manager>`).
 *
 * @fires {tag}-render - Cancelable. Dispatched when the element becomes
 *   active and is about to place template content into the host.
 *   `event.detail` is a thunk that performs the load (if not already
 *   loaded) and renders the children, returning a Promise that resolves
 *   once the corresponding `ready-on` event fires (or immediately if
 *   `ready-on` is unset). The promise rejects if the element is torn
 *   down mid-flight (`startTeardown` while loading / `delaying-ready`).
 *   Call `preventDefault()` to defer rendering and invoke
 *   `event.detail()` later.
 * @fires {tag}-unrender - Cancelable. Dispatched when the element becomes
 *   inactive and content is already painted. `event.detail` is a thunk
 *   that removes the rendered children. Call `preventDefault()` to defer
 *   the removal. Not fired when teardown cancels an in-flight load —
 *   that path emits `aborted` instead.
 * @fires {tag}-did-render - Dispatched after the template content has
 *   actually been placed into the host.
 * @fires {tag}-did-unrender - Dispatched after rendered children have been
 *   removed from the host.
 * @fires {tag}-error - Dispatched when the template promise rejects with
 *   anything other than an `AbortError`.
 * @fires {tag}-aborted - Dispatched when an in-flight load / ready wait is
 *   canceled because `is-active` was unset (via `startTeardown`).
 *
 * @default-action {tag}-render - Invokes `event.detail()` to load (if
 *   needed) and render the template into the host.
 * @default-action {tag}-unrender - Invokes `event.detail()` to remove
 *   rendered children from the host.
 * @default-action {tag}-reload - Aborts any in-flight fetch and re-resolves
 *   the template, forcing a cache bypass for URL refs.
 *
 * @listens {tag}-reload - Dispatch this event at the element to force a
 *   template reload (useful after remote content changes).
 *
 * @child ?template - Optional immediate `<template>` child used when
 *   `template-ref` is the default `":scope > template"`. Not required when
 *   `template-ref` points at a selector or URL elsewhere.
 * @child ?iframe[data-render-host] - Required when `host-ref="iframe"`.
 *   Content paints into `iframe.contentDocument.body`. Provide your own
 *   iframe (e.g. with `srcdoc`); the element will not create one.
 */

export const RenderableElement = Nucleus.compose([
  AbortableElement,
  Nucleus({
    tag: "noop-tag",
    events: {
      ["render"]: {
        prefixWithTag: true,
      },
      ["unrender"]: {
        prefixWithTag: true,
      },
      ["did-render"]: {
        prefixWithTag: true,
      },
      ["did-unrender"]: {
        prefixWithTag: true,
      },
      ["reload"]: {
        prefixWithTag: true,
      },
      error: {
        prefixWithTag: true,
      },
    },
    props: {
      /**
       * @option
       * Source `<template>` — in-document selector or remote URL.
       * Changing mid-flight aborts and reloads. Can use `:scope` to
       * relatively select elements: e.g. `main:has(:scope) > template`
       * @default :scope > template
       * @values <CSS Selector> | <URL>
       */
      templateRef: {
        type: String,
        defaultValue: () => ":scope > template",
      },
      /**
       * @option
       * Skip the in-memory response cache (URL `template-ref` only).
       */
      bypassCache: Boolean,
      /**
       * @option
       * When to fetch the template, independent of when it renders.
       * `""` aliases `eager`.
       * @default lazy
       */
      preFetch: {
        type: String,
        isValid: (value: string) =>
          // lazy is default. will only fetch when needed.
          // empty string is alias for eager
          ["", "eager", "idle", "lazy"].includes(value),
        defaultValue: () => "lazy",
      },
      /**
       * @option
       * Reuse the same live nodes across unrender / render (held on
       * `_persistedTree`) so form values, scroll position, and subtree
       * state survive toggles.
       */
      persistContent: Boolean,
      /**
       * @option
       * Where rendered children land. Unset = this element's light DOM.
       * `shadow` attaches an open shadow root. `iframe` paints into a
       * child `<iframe data-render-host>` body (you supply the iframe —
       * useful for sandboxed / third-party document isolation). Any
       * other value is a portal selector.
       * @values shadow | iframe | <CSS Selector>
       */
      hostRef: String,
      /**
       * @option
       * Event name that marks rendered children "ready". Until it fires,
       * `delaying-ready` is set so CSS can hide the host for a
       * coordinated paint / view transition.
       * @values <Event Name>
       */
      readyOn: String,
      /**
       * @option
       * @state
       * Master switch. Set to load (if needed) and render; unset to
       * unrender. Drive from visibility, route match, hover, etc.
       */
      isActive: Boolean,
      /**
       * @state
       * Template fetch in flight.
       */
      isLoading: Boolean,
      /**
       * @state
       * Template resolved at least once. Stays set across `is-active`
       * toggles so consumers know later paints are warm (URL refs reuse
       * the shared fetch cache in uikit-utils). Cleared when
       * `template-ref` changes or `{tag}-reload` forces a fresh resolve.
       */
      didLoad: Boolean,
      /**
       * @state
       * Latest template fetch rejected (excluding abort). Fires with
       * the `error` event.
       */
      isError: Boolean,
      /**
       * @state
       * Between `render` and the matching `ready-on` event. Hook with
       * CSS for coordinated paints / view transitions.
       */
      delayingReady: Boolean,
      // private state
      templatePromise: Promise as unknown as ConstructorType<
        Promise<HTMLTemplateElement>
      >,
      // Live tree retained only when `persist-content` is set. Cleared on
      // template change / reload. Without persist, each paint re-resolves
      // (URL hits `TEMPLATES`) and `importNode`s a fresh clone.
      _persistedTree: Object as unknown as ConstructorType<Node | null>,
      // current resolved render-host (null until set up, or while an
      // iframe host is still loading). Falls back to the element itself
      // for rendering when null. Not reflected as an attribute.
      renderHost: Object as unknown as ConstructorType<
        Element | ShadowRoot | null
      >,
      readyPromiseObject: Object as unknown as ConstructorType<PromiseObject>,
    },
  }),
])
  .defineMethods({
    setCanceledState: () => [
      { doAbort: [] },
      {
        templatePromise: null,
        isLoading: false,
        didLoad: false,
        isError: false,
        delayingReady: false,
      },
    ],
    /**
     * Resolves `hostRef` into a concrete render-host node:
     *   - unset/empty   -> null (caller falls back to the element itself)
     *   - "shadow"      -> element.shadowRoot (attaches one on first call)
     *   - "iframe"      -> child `iframe[data-render-host]` body (null if
     *                      missing or still loading; load handler sets
     *                      `renderHost` and re-triggers paint)
     *   - any other str -> selectOne(value, { scope: element })
     */
    resolveRenderHost: (element) => {
      const ref = element.hostRef as string | undefined;
      if (!ref) return { returns: null };
      if (ref === "shadow") {
        return {
          returns: element.shadowRoot ?? element.attachShadow({ mode: "open" }),
        };
      }
      if (ref === "iframe") {
        const iframe = element.querySelector(
          `:scope > iframe[${IFRAME_HOST_ATTR}]`
        ) as HTMLIFrameElement | null;
        if (!iframe) return { returns: null };
        const takeBody = () => iframe.contentDocument?.body ?? null;
        const body = takeBody();
        if (body) return { returns: body };
        // Author-provided iframe not ready yet — wait for load, then paint.
        // With parser-created `srcdoc` iframes, `load` may have already
        // fired before upgrade; re-probe on a microtask as well.
        if (!pendingIframeLoads.has(iframe)) {
          pendingIframeLoads.add(iframe);
          let settled = false;
          const onReady = () => {
            const readyBody = takeBody();
            if (!readyBody) return;
            if (settled) return;
            settled = true;
            pendingIframeLoads.delete(iframe);
            iframe.removeEventListener("load", onReady);
            if (element.hostRef !== "iframe" || !iframe.isConnected) return;
            element.renderHost = readyBody;
            if (!element.isActive) return;
            // @ts-expect-error TODO defineMethods
            if (element._persistedTree) element.renderChildren();
            // @ts-expect-error TODO defineMethods
            else element.attemptLoad();
          };
          iframe.addEventListener("load", onReady);
          queueMicrotask(onReady);
        }
        return { returns: null };
      }
      return { returns: selectOne(ref, { scope: element }) };
    },
    renderChildren: (element, resolved?: Node) => {
      const source = resolved ?? element._persistedTree;
      if (!source) return;
      // host configured but not yet ready (e.g. iframe still loading).
      // The iframe's load handler retriggers this call.
      if (element.hostRef && !element.renderHost) return;
      const host = (element.renderHost ?? element) as Element;
      const children = [
        element.persistContent
          ? source
          : (document.importNode(source, true) as Element),
      ];
      if (replaceNonTemplateChildren(host, children as Node[])) {
        return [
          !element.readyOn && { completeReady: [] },
          {
            emits: [["element-rendered-children"], ["did-render"]],
          },
        ];
      }
    },
    unrenderChildren: (element) => {
      if (element.hostRef && !element.renderHost) return;
      const host = (element.renderHost ?? element) as Element;
      if (replaceNonTemplateChildren(host, [])) {
        return [
          // Drop the non-persist source handle; `didLoad` stays so
          // consumers know a warm re-resolve is available. With
          // `persist-content`, keep `_persistedTree` (detached live nodes).
          !element.persistContent && { _persistedTree: null },
          {
            emits: [["element-unrendered-children"], ["did-unrender"]],
          },
        ];
      }
    },
    // @ts-ignore TODO defineMethods
    startTeardown: ({ isLoading, delayingReady, unrenderChildren }) => {
      return isLoading || delayingReady
        ? [
            { setCanceledState: [] },
            { emit: ["aborted"] },
            { completeReady: ["reject"] },
          ]
        : {
            emit: [
              // even though these events are emitted synchronously, it's still
              // necessary to emit them in order, for listening parents to behave
              // correctly.
              "unrender",
              // do not return promise, as this operation is sync
              { detail: unrenderChildren },
            ],
          };
    },
    // @ts-ignore TODO defineMethods
    setupRenderHost: ({ resolveRenderHost }) => ({
      renderHost: resolveRenderHost(),
    }),
    // Clears the current host's children during a `hostRef` retarget so the
    // immediately-following paint can retarget without a full teardown.
    clearHostChildren: (element) => {
      const host = (element.renderHost ?? element) as Element;
      if (replaceNonTemplateChildren(host, [])) {
        return {
          emits: [["element-unrendered-children"], ["did-unrender"]],
        };
      }
    },
    attemptLoad: (element, opts: { forceBypassCache?: boolean } = {}) => {
      const { templatePromise, isLoading, _persistedTree } = element;
      return [
        !templatePromise &&
          !isLoading &&
          !_persistedTree && {
            isLoading: true,
            isError: false,
            templatePromise: initTemplatePromise(element, opts),
          },
      ];
    },
    attemptPreFetch: (
      // @ts-ignore TODO defineMethods
      { preFetch, isActive, attemptLoad },
      opts: { forceBypassCache?: boolean } = {}
    ) => {
      // if pre-fetch is eager or empty attr || or if the element is active,
      if (["eager", ""].includes(preFetch as string) || isActive)
        return { attemptLoad: [] };
      else if (preFetch === "idle") {
        const cb = () => {
          // this double-checks that `preFetch` was not changed in the meantime
          // Would use cancelIdleCallback, but it is not supported in Safari
          if (preFetch === "idle") {
            attemptLoad(opts);
          }
        };
        // fallback: wait for next frame paint before fetching
        requestIdleCb(cb, 17);
      }
    },
    changeTemplate: (
      { templatePromise, isActive },
      opts: { forceBypassCache?: boolean } = {}
    ) => [
      templatePromise && {
        setCanceledState: [],
      },
      {
        didLoad: false,
        _persistedTree: null,
        isError: false,
      },
      // bypass the in-memory template cache so reload always reflects the
      // latest source content (relevant when the templateRef is a URL).
      isActive ? { attemptLoad: [opts] } : { attemptPreFetch: [opts] },
    ],
    readyContent: () => ({
      delayingReady: false,
    }),
    // @ts-ignore TODO defineMethods
    startReady: ({ readyOn, readyContent }) => {
      const readyPromiseObject = makePromiseObject();
      if (readyOn) {
        // ignore abort rejects — readyContent only runs on success
        readyPromiseObject!.promise.then(readyContent, () => {});
      }
      return [readyOn && { delayingReady: true }, { readyPromiseObject }];
    },
    completeReady: (el, name: any) => {
      const { readyPromiseObject } = el;
      // this method may be called multiple times, since readyOn event may be emitted multiple times
      // pass `"reject"` when tearing down mid-flight so waiters (e.g. spa-manager)
      // can settle without treating the abort as a successful ready
      if (name === "reject") {
        // attach before reject so abort is not an unhandled rejection when
        // no parent (yet) is awaiting the ready promise
        readyPromiseObject?.promise.catch(() => {});
        readyPromiseObject?.reject?.();
      } else {
        readyPromiseObject?.resolve?.();
      }
      return {
        readyPromiseObject: null,
      };
    },
    renderCallback: ({ isActive, _persistedTree, readyPromiseObject }) =>
      // need to check `isActive` again because
      // 1. we don't know if/when the consumer will call this
      // 2. if the load was canceled (`isActive`: false) in the interim
      isActive
        ? [
            _persistedTree ? { renderChildren: [] } : { attemptLoad: [] },
            { returns: readyPromiseObject?.promise },
          ]
        : { readyPromiseObject: null },
  })
  .onPropChanged("readyOn", ({ readyOn, completeReady }, previous) => [
    previous.readyOn && {
      removeListener: [previous.readyOn, completeReady],
    },
    readyOn && {
      addListener: [readyOn, completeReady],
    },
  ])
  .onPropSet("preFetch", () => ({
    attemptPreFetch: [],
  }))
  // if templateRef is removed or changed to a different truthy value, reset state
  .onPropChanged("templateRef", () => ({
    changeTemplate: [],
  }))
  .onEventDefault("reload", () => ({
    changeTemplate: [{ forceBypassCache: true }],
  }))
  // Re-target rendering when `hostRef` is set, changed, or unset. Items
  // are applied in order: clear the old host's children (so a kept host
  // — element, shadow root, iframe body, or external selector target —
  // is not left with stale content), resolve the new host, then re-render.
  //
  // With `persist-content`, `_persistedTree` is re-placed. Without it,
  // `attemptLoad` re-resolves (URL refs hit the shared fetch cache).
  //
  // The iframe case may resolve asynchronously: if the author iframe's
  // document is not ready, `resolveRenderHost` returns null and its load
  // handler re-triggers paint once the body is available.
  .onPropChanged("hostRef", ({ isActive, _persistedTree }) => [
    // Clear the previous host (light DOM / shadow / iframe body / portal)
    // before resolving the new one. Author-owned iframes are kept; only
    // their body children are cleared via `renderHost`.
    isActive && { clearHostChildren: [] },
    { setupRenderHost: [] },
    isActive && (_persistedTree ? { renderChildren: [] } : { attemptLoad: [] }),
  ])
  .onPromiseResolved(
    "templatePromise",
    ({ isActive, persistContent }, result) => [
      {
        // Only retain the live tree when `persist-content` asks for it.
        // Non-persist paints receive `resolved` as a method arg below.
        _persistedTree: persistContent ? result.templatePromise : null,
        templatePromise: null,
        isLoading: false,
        didLoad: true,
        isError: false,
      },
      isActive && { renderChildren: [result.templatePromise] },
    ]
  )
  .onPromiseRejected("templatePromise", ({ localName }, result) => {
    if (result.templatePromise?.name !== "AbortError") {
      UIKitLogger.error(
        `${localName}: template load failed`,
        result.templatePromise
      );
      return {
        templatePromise: null,
        isLoading: false,
        didLoad: false,
        isError: true,
        emit: ["error"],
      };
    } else {
      UIKitLogger.debug("templatePromise was aborted");
    }
  })
  .onPropUnset("isActive", () => ({ startTeardown: [] }))
  .onPropSet("isActive", ({ renderCallback }) => [
    // Re-resolve host on activate so a late-ready author iframe is picked up
    // even if `host-ref` was set before its document body existed.
    { setupRenderHost: [] },
    { startReady: [] },
    { emit: ["render", { detail: renderCallback }] },
  ])
  // Abort in-flight template work when the node leaves the document so
  // test teardown / SPA unmounts don't surface spurious "Failed to find
  // template" errors after the light-DOM source is gone.
  .onDisconnected(
    ({ templatePromise, isMoving }) =>
      !isMoving &&
      templatePromise && {
        setCanceledState: [],
      }
  )
  .onEventDefault("render", (_, { detail }) => {
    detail();
  })
  .onEventDefault("unrender", (_, { detail }) => {
    detail();
  })
  .onError(({ localName }, error) => {
    UIKitLogger.error(`${localName}:`, error);
  });
