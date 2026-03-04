import { AbortableElement } from "@excom-dev/abortable-element";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { requestIdleCb } from "@excom-dev/uikit-shims";
import {
  replaceNonTemplateChildren,
  resolveTemplateContent,
} from "@excom-dev/uikit-utils";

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
      templateRef: String,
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
      renderPromiseObject:
        Object as unknown as ConstructorType<RenderPromiseObject>,
      // defined by subclasses
      getRef: Function,
    },
  }),
])
  .defineMethods({
    renderChildren: (element) => {
      if (!element.templateContent) return;
      const children = [
        element.persistContent
          ? element.templateContent
          : (document.importNode(element.templateContent, true) as Element),
      ];
      if (replaceNonTemplateChildren(element, children as Node[])) {
        return [
          !element.renderedOn && { resolveRenderPromise: [] },
          {
            emits: [["element-rendered-children"], ["did-render"]],
          },
        ];
      }
    },
    unrenderChildren: (element) => {
      if (replaceNonTemplateChildren(element, [])) {
        return [
          !element.persistContent && { templateContent: null, didLoad: false },
          {
            emits: [["element-unrendered-children"], ["did-unrender"]],
          },
        ];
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
        getRef,
      } = element;
      return [
        !templatePromise &&
          !isLoading &&
          !didLoad && {
            isLoading: true,
            isError: false,
            templatePromise: resolveTemplateContent(
              templateRef ? getRef?.() : ":scope > template",
              {
                scope: element,
                bypassCache: bypassCache,
                reqInit: { signal: abortController.signal },
              }
            ),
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
    ({ templateRef }, previous) =>
      (!templateRef || (templateRef && previous.templateRef)) && [
        {
          cancelPromise: ["templatePromise"],
        },
        {
          // even though cancelPromise will set these, they are still necessary to reset in the case
          // where there is no active promise to cancel
          didLoad: false,
          isError: false,
        },
      ]
  )
  .onPropSet("templateRef", ({ isActive }) => [
    // if isActive, start loading immediately, otherwise attempt pre-fetch
    isActive ? { attemptLoad: [] } : { attemptPreFetch: [] },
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
  .onPromiseCancelled("templatePromise", () => [
    { doAbort: [] },
    {
      templatePromise: null,
      isLoading: false,
      didLoad: false,
      isError: false,
    },
  ])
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
