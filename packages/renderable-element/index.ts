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
          if (element.isActive && element.didLoad) {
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
 * @fires {tag}-render - Cancelable. Dispatched when the element becomes active and is about to place template content into the host. `event.detail` is a thunk that performs the load (if not already loaded) and renders the children, returning a Promise that resolves once the corresponding `renderedOn` event fires (or immediately if `renderedOn` is unset). `preventDefault()` to defer rendering and call `event.detail()` later.
 * @fires {tag}-unrender - Cancelable. Dispatched when the element becomes inactive. `event.detail` is a thunk that removes the rendered children. `preventDefault()` to defer the removal.
 * @fires {tag}-did-render - Dispatched after the template content has actually been placed into the host.
 * @fires {tag}-did-unrender - Dispatched after rendered children have been removed from the host.
 * @fires {tag}-error - Dispatched when the template promise rejects with anything other than an `AbortError`.
 */

export interface RenderPromiseObject {
  promise: Promise<void>;
  resolve: (value: void) => void;
  reject: (reason?: any) => void;
}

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
      error: {
        prefixWithTag: true,
      },
    },
    props: {
      /**
       * @option
       * Selector or URL used to resolve the source `<template>`. Defaults
       * to `":scope > template"`, which picks up the first direct
       * `<template>` child. Accepts any value supported by
       * `resolveTemplateContent`: in-document CSS selectors, remote URLs
       * (fetched on demand), etc. Changing it mid-flight aborts the
       * previous request and reloads.
       */
      templateRef: {
        type: String,
        defaultValue: () => ":scope > template",
      },
      /**
       * @option
       * When set, the underlying template fetch skips the in-memory
       * response cache and forces a fresh network round-trip. Only
       * meaningful for `template-ref` values that resolve to a URL.
       */
      bypassCache: Boolean,
      /**
       * @option
       * Controls when the template is fetched, independently of when it
       * is rendered. One of `lazy` (default — fetch on first activation),
       * `eager` (fetch immediately on attribute set; `pre-fetch=""` is an
       * alias), or `idle` (fetch via `requestIdleCallback`, falling back
       * to a short timeout).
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
       * When set, the resolved template node is reused instead of cloned
       * on each render, so any state (form values, scroll position,
       * subtree mutations) survives across unrender / render cycles.
       * Without it, every render imports a fresh copy and the previous
       * subtree is discarded.
       */
      persistContent: Boolean,
      /**
       * @option
       * Configures where rendered children land.
       * - unset (default): renders into the element's light DOM (the
       *   element itself is the host).
       * - `"shadow"`: attaches an open shadow root on first render and
       *   places content there.
       * - `"iframe"`: appends an `<iframe>` child and renders into its
       *   `body`, isolating styles, scripts, and the document context
       *   from the host page.
       * - any other value: treated as a CSS selector and resolved with
       *   `selectOne()` against this element's scope; rendered into the
       *   selected element.
       */
      hostRef: String,
      /**
       * @option
       * Name of an event whose dispatch signals that downstream consumers
       * are done reacting to the render (e.g. a parent has finished its
       * view transition). The promise returned from the `render` event's
       * `detail()` thunk only resolves once an event of this name fires
       * on the element. While waiting, `delaying-paint` is set so CSS can
       * hide the element until the paint is committed.
       */
      renderedOn: String,
      /**
       * @option
       * Master switch for the render lifecycle. Setting it loads the
       * template (if not already loaded) and renders it into the host;
       * unsetting it unrenders. Subclasses typically toggle this in
       * response to their own conditions (e.g. visibility, route match).
       */
      isActive: Boolean,
      /**
       * @state
       * `true` while the template fetch is in flight.
       */
      isLoading: Boolean,
      /**
       * @state
       * `true` once the template has been successfully resolved at least
       * once. Cleared if `template-ref` changes or the template is fully
       * unrendered (without `persist-content`).
       */
      didLoad: Boolean,
      /**
       * @state
       * `true` if the most recent template fetch rejected (excluding
       * `AbortError`). The `error` event fires alongside this.
       */
      isError: Boolean,
      /**
       * @state
       * `true` between the `render` event firing and the matching
       * `renderedOn` event resolving. Useful with CSS to hide the
       * element until a coordinated paint is ready (e.g.
       * `:host([delaying-paint]) { display: none; }`).
       */
      delayingPaint: Boolean,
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
      renderPromiseObject:
        Object as unknown as ConstructorType<RenderPromiseObject>,
    },
  }),
])
  .defineMethods({
    setCancelledState: () => [
      { doAbort: [] },
      {
        templatePromise: null,
        isLoading: false,
        didLoad: false,
        isError: false,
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
          !element.renderedOn && { resolveRenderPromise: [] },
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
          !element.persistContent && { templateContent: null, didLoad: false },
          {
            emits: [["element-unrendered-children"], ["did-unrender"]],
          },
        ];
      }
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
    attemptLoad: (element) => {
      const {
        templateRef,
        templatePromise,
        bypassCache,
        abortController,
        isLoading,
        didLoad,
      } = element;
      return [
        !templatePromise &&
          !isLoading &&
          !didLoad && {
            isLoading: true,
            isError: false,
            templatePromise: resolveTemplateContent(templateRef, {
              scope: element,
              bypassCache: bypassCache,
              reqInit: { signal: abortController.signal },
            }),
          },
      ];
    },
    // @ts-ignore TODO defineMethods
    attemptPreFetch: ({ preFetch, isActive, attemptLoad }) => {
      // if pre-fetch is eager or empty attr || or if the element is active,
      if (["eager", ""].includes(preFetch as string) || isActive)
        return { attemptLoad: [] };
      else if (preFetch === "idle") {
        const cb = () => {
          // this double-checks that `preFetch` was not changed in the meantime
          // Would use cancelIdleCallback, but it is not supported in Safari
          if (preFetch === "idle") {
            attemptLoad();
          }
        };
        // fallback: wait for next frame paint before fetching
        requestIdleCb(cb, 17);
      }
    },
    resolveRenderPromise: ({ renderPromiseObject }) => {
      // this method may be called multiple times, since renderedOn event may be emitted multiple times
      renderPromiseObject?.resolve();
      return {
        renderPromiseObject: null,
      };
    },
  })
  .onPropChanged(
    "renderedOn",
    ({ renderedOn, resolveRenderPromise }, previous) => [
      previous.renderedOn && {
        removeListener: [previous.renderedOn, resolveRenderPromise],
      },
      renderedOn && {
        addListener: [renderedOn, resolveRenderPromise],
      },
    ]
  )
  .onPropSet("preFetch", () => ({
    attemptPreFetch: [],
  }))
  // if templateRef is removed or changed to a different truthy value, reset state
  .onPropChanged(
    "templateRef",
    ({ templateRef, templatePromise }, previous) =>
      templateRef &&
      previous.templateRef && [
        templatePromise && {
          setCancelledState: [],
        },
        {
          didLoad: false,
          isError: false,
        },
      ]
  )
  .onPropSet("templateRef", ({ isActive }) => [
    // if isActive, start loading immediately, otherwise attempt pre-fetch
    isActive ? { attemptLoad: [] } : { attemptPreFetch: [] },
  ])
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
  .onPropChanged("hostRef", ({ isActive, didLoad }, previous) => [
    isActive && previous.hostRef !== "iframe" && { clearHostChildren: [] },
    previous.hostRef === "iframe" && { teardownIframeHost: [] },
    { setupRenderHost: [] },
    isActive && didLoad && { renderChildren: [] },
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
  .onPromiseRejected("templatePromise", (_, result) => {
    if (result.templatePromise?.name !== "AbortError") {
      UIKitLogger.error("error: ", result);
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
  .onPropUnset("isActive", ({ unrenderChildren }) => ({
    emit: [
      // even though these events are emitted synchronously, it's still
      // necessary to emit them in order, for listening parents to behave
      // correctly.
      "unrender",
      {
        // do not return promise, as this operation is sync
        detail: unrenderChildren,
      },
    ],
  }))
  .onPropSet("isActive", (element) => {
    const { didLoad, attemptLoad, renderChildren, renderedOn } = element;
    const renderPromiseObject = {} as unknown as RenderPromiseObject;
    renderPromiseObject.promise = new Promise((resolve, reject) => {
      renderPromiseObject.resolve = resolve;
      renderPromiseObject.reject = reject;
    });
    if (renderedOn) {
      renderPromiseObject!.promise.then(() => {
        element.delayingPaint = false;
      });
    }
    return [
      renderedOn && { delayingPaint: true },
      { renderPromiseObject },
      {
        emit: [
          "render",
          {
            detail: () => {
              if (!didLoad) {
                attemptLoad();
              } else {
                renderChildren();
              }
              return renderPromiseObject.promise;
            },
          },
        ],
      },
    ];
  })
  .onEventDefault("render", (_, { detail }) => {
    detail();
  })
  .onEventDefault("unrender", (_, { detail }) => {
    detail();
  })
  .onError((element, error) => {
    UIKitLogger.error(element, error);
  });
