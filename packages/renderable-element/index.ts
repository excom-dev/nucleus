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

/*
 * RenderableElement is a Nucleus super class that handles rendering
 * content based on a template reference and manages the state of loading,
 * error, and rendering children.
 *
 * It provides methods to start rendering, unrendering, and aborting requests,
 * as well as handling promises for template content.
 *
 * Notes:
 * - The events configured with `prefixWithTag: true` will be `${tagName}-${eventType}`, event for the subclasses
 * - Subclasses only need to NECCESSARILY toggle the `isActive` to use this super class' functionality.
 * - This super class provides many events and state properties for the subclasses to hook into. It even provides the renderCallback in the make-update event, so listeners can preventDefault() and call it at their own discretion.
 * - Lifecycle:
 *    - Only makes request if request is not being (or already been) made.
 *    - Once request returns, checks if isActive. If so, it renders the template content.
 *    - When isActive is set, render content if it's already been fetched, if not, trigger loading.
 *    - When isActive is unset, unrender content.
 *    - If templateRef is changed, it will reset the state, abort existing request (if one exists), and start loading the new template (if it's eligible).
 *    - When loading or synchronously rendering, it will emit `render` event. Once render is ready to execute synchronously, it will fire `make-update` event with a detail function that will render the content.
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
      // options
      templateRef: {
        type: String,
        defaultValue: () => ":scope > template",
      },
      bypassCache: Boolean,
      preFetch: {
        type: String,
        isValid: (value: string) =>
          // lazy is default. will only fetch when needed.
          // empty string is alias for eager
          ["", "eager", "idle", "lazy"].includes(value),
        defaultValue: () => "lazy",
      },
      // when persistContent is true, the template content will not be cloned, so previous children that were removed
      // will be added-back when the template is rendered again.
      persistContent: Boolean,
      /**
       * @option Configures where rendered children land.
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
      // dispatch the make-update event once this event is heard
      renderedOn: String,
      // hybrid
      isActive: Boolean,
      // public state
      isLoading: Boolean,
      didLoad: Boolean,
      isError: Boolean,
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
