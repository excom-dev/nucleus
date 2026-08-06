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
const IFRAME_BASE_DOC =
  "<!doctype html><html><head></head><body></body></html>";

/*
 * Resolves the configured `hostRef` value into a concrete render-host node:
 *   - unset/empty   -> null   (caller falls back to the element itself)
 *   - "shadow"      -> element.shadowRoot (attaches one on first call)
 *   - "iframe"      -> iframe.contentDocument.body (creates the iframe on
 *                      first call; returns null until the iframe's `load`
 *                      event fires, at which point the handler reassigns
 *                      `renderHost` and re-triggers `renderChildren`)
 *   - any other str -> selectOne(value, { scope: element })
 *
 * Returning `null` for the async-iframe case is intentional: it lets
 * `renderChildren`/`unrenderChildren` bail out cleanly until the load
 * handler retriggers them with a non-null `renderHost`.
 */
const resolveRenderHost = (
  // The Nucleus `element` is fully typed inside method bodies, but the
  // helper is invoked from there so we accept a loose shape.
  element: any
): Element | ShadowRoot | null => {
  const ref = element.hostRef as string | undefined;
  if (!ref) return null;
  if (ref === "shadow") {
    return element.shadowRoot ?? element.attachShadow({ mode: "open" });
  }
  if (ref === "iframe") {
    let iframe = element.querySelector(
      `:scope > iframe[${IFRAME_HOST_ATTR}]`
    ) as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.setAttribute(IFRAME_HOST_ATTR, "");
      iframe.srcdoc = IFRAME_BASE_DOC;
      iframe.addEventListener(
        "load",
        () => {
          // Discard the load if `hostRef` was changed (or the iframe was
          // removed) between creation and the load event firing.
          if (
            element.hostRef !== "iframe" ||
            !iframe!.isConnected ||
            !iframe!.contentDocument
          ) {
            return;
          }
          element.renderHost = iframe!.contentDocument.body;
          if (element.isActive && element.templateContent) {
            element.renderChildren();
          }
        },
        { once: true }
      );
      element.appendChild(iframe);
    }
    return iframe.contentDocument?.body ?? null;
  }
  return selectOne(ref, { scope: element });
};

const initTemplatePromise = async (
  element,
  opts: { forceBypassCache?: boolean } = {}
) => {
  const { templateRef, bypassCache, abortController } = element;
  let templateValue;
  try {
    templateValue = await resolveTemplateContent(templateRef, {
      scope: element,
      bypassCache: bypassCache || opts.forceBypassCache,
      reqInit: { signal: abortController.signal },
    });
  } catch (_) {
    throw new Error(`Failed to find template: ${templateRef}`);
  }
  return templateValue;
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
 * attached shadow root, an injected `<iframe>`, or any selector-resolved
 * element). Not a registered element on its own (tag is intentionally
 * `noop-tag`) — compose it via `Nucleus.compose([RenderableElement, ...])`
 * and the consumer element inherits every attribute, state, and event
 * declared below.
 *
 * Subclasses only need to toggle `is-active` to drive the lifecycle:
 * setting it triggers loading (if needed) and renders the template;
 * unsetting it unrenders. Templates are resolved via
 * `resolveTemplateContent`, so `template-ref` accepts in-document selectors
 * (`":scope > template"`, the default) as well as URLs to remote
 * templates.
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
       * Reuse the same nodes across unrender / render so form values,
       * scroll position, and subtree state survive toggles.
       */
      persistContent: Boolean,
      /**
       * @option
       * Where rendered children land. Unset = this element's light DOM.
       * `shadow` / `iframe` isolate; any other value is a portal
       * selector.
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
       * Template resolved at least once. Cleared when `template-ref`
       * changes or content is fully unrendered (without
       * `persist-content`).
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
      templateContent: HTMLTemplateElement,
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
    renderChildren: (element) => {
      if (!element.templateContent) return;
      // host configured but not yet ready (e.g. iframe still loading).
      // The iframe's load handler retriggers this call.
      if (element.hostRef && !element.renderHost) return;
      const host = (element.renderHost ?? element) as Element;
      const children = [
        element.persistContent
          ? element.templateContent
          : (document.importNode(element.templateContent, true) as Element),
      ];
      if (replaceNonTemplateChildren(host, children as Node[])) {
        return [
          // keep `templateContent` so host-ref retargets / re-renders can
          // reuse the resolved source without a refetch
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
          !element.persistContent && {
            templateContent: null,
          },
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
    setupRenderHost: (element) => ({
      renderHost: resolveRenderHost(element),
    }),
    teardownIframeHost: (element) => {
      const iframe = element.querySelector(
        `:scope > iframe[${IFRAME_HOST_ATTR}]`
      ) as HTMLIFrameElement | null;
      iframe?.remove();
    },
    // Clears the current host's children without resetting `templateContent`
    // or `didLoad`. Used during a `hostRef` change so the source template
    // stays loaded and the immediately-following `renderChildren` can place
    // it into the newly resolved host.
    clearHostChildren: (element) => {
      const host = (element.renderHost ?? element) as Element;
      if (replaceNonTemplateChildren(host, [])) {
        return {
          emits: [["element-unrendered-children"], ["did-unrender"]],
        };
      }
    },
    attemptLoad: (element, opts: { forceBypassCache?: boolean } = {}) => {
      const { templatePromise, isLoading, templateContent } = element;
      return [
        !templatePromise &&
          !isLoading &&
          !templateContent && {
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
    renderCallback: ({ isActive, templateContent, readyPromiseObject }) =>
      // need to check `isActive` again because
      // 1. we don't know if/when the consumer will call this
      // 2. if the load was canceled (`isActive`: false) in the interim
      isActive
        ? [
            !templateContent ? { attemptLoad: [] } : { renderChildren: [] },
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
  // — element, shadow root, or external selector target — is not left
  // with stale content), drop any iframe artifact previous use left
  // behind, resolve the new host, then re-render into it.
  //
  // `clearHostChildren` is used instead of `unrenderChildren` because
  // the latter also resets `templateContent`/`didLoad` (needed for
  // templateRef-driven re-fetches), which would force the trailing
  // `renderChildren` to bail. The template source hasn't changed — only
  // the destination — so we keep it loaded and re-place it.
  //
  // The iframe case resolves asynchronously: `setupRenderHost` creates
  // the iframe and returns null while it loads; the trailing
  // `renderChildren` no-ops, and the iframe's load handler re-triggers
  // `renderChildren` once the body is ready.
  .onPropChanged("hostRef", ({ isActive, templateContent }, previous) => [
    isActive && previous.hostRef !== "iframe" && { clearHostChildren: [] },
    previous.hostRef === "iframe" && { teardownIframeHost: [] },
    { setupRenderHost: [] },
    isActive && templateContent && { renderChildren: [] },
  ])
  .onPromiseResolved("templatePromise", ({ isActive }, result) => [
    {
      templateContent: result.templatePromise,
      templatePromise: null,
      isLoading: false,
      didLoad: true,
      isError: false,
    },
    isActive && { renderChildren: [] },
  ])
  .onPromiseRejected("templatePromise", (element, result) => {
    if (result.templatePromise?.name !== "AbortError") {
      UIKitLogger.error(element, result);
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
    { startReady: [] },
    { emit: ["render", { detail: renderCallback }] },
  ])
  .onEventDefault("render", (_, { detail }) => {
    detail();
  })
  .onEventDefault("unrender", (_, { detail }) => {
    detail();
  })
  .onError((element, error) => {
    UIKitLogger.error(element, error);
  });
