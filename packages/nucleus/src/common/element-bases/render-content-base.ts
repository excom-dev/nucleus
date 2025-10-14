import { Nucleus } from "../../nucleus";
import {
  CommonLogger,
  replaceNonTemplateChildren,
  resolveTemplateContent,
} from "../index";
import { AbortControllerBase } from "./abort-controller-base";
import { requestIdleCb } from "../utils";

/*
 * RenderContentBase is a Nucleus super class that handles rendering
 * content based on a template reference and manages the state of loading,
 * error, and rendering children.
 *
 * It provides methods to start rendering, unrendering, and aborting requests,
 * as well as handling promises for template content.
 *
 * Notes:
 * - The events configured with `prefixWithTag: true` will be `${tagName}-${eventType}`, event for the subclasses
 * - Subclasses only need to NECCESSARILY toggle the `isActive` to use this super class' functionality.
 * - This super class provides many events and state properties for the subclasses to hook into. It even provides the renderCallback in the start-unrender/render events, so listeners can preventDefault() and call it at their own discretion.
 * - Lifecycle:
 *    - Only makes request if request is not being (or already been) made.
 *    - Once request returns, checks if isActive. If so, it renders the template content.
 *    - When isActive is set, render content if it's already been fetched, if not, trigger loading.
 *    - When isActive is unset, unrender content.
 *    - If templateRef is changed, it will reset the state, abort existing request (if one exists), and start loading the new template (if it's eligible).
 *    - When loading or synchronously rendering, it will emit `will-update` event. Once render is ready to execute synchronously, it will fire `start-render` event with a detail function that will render the content.
 */

export const RenderContentBase = Nucleus.compose([
  AbortControllerBase,
  Nucleus({
    tag: "noop-tag",
    events: {
      ["will-update"]: {
        prefixWithTag: true,
      },
      ["start-unrender"]: {
        prefixWithTag: true,
      },
      ["start-render"]: {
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
      // eager | idle | lazy - lazy is default. will only fetch when needed.
      preFetch: String,
      // when persistContent is true, the template content will not be cloned, so previous children that were removed
      // will be added-back when the template is rendered again.
      persistContent: Boolean,
      // once this event is heard, resolve promise in start-render event detail
      renderedOn: String,
      // hybrid
      isActive: Boolean,
      // public state
      isLoading: Boolean,
      didLoad: Boolean,
      isError: Boolean,
      delayingPaint: Boolean,
      // private state
      templatePromise: Promise,
      templateContent: HTMLTemplateElement,
      // defined by subclasses
      getRef: Function,
    },
  }),
])
  .defineMethods({
    renderChildren: (element, children: Node[] = []) => {
      if (replaceNonTemplateChildren(element, children)) {
        return { emits: [["element-rendered-children"], ["did-render"]] };
      }
    },
    unrenderChildren: (element, children: Node[] = []) => {
      if (replaceNonTemplateChildren(element, children)) {
        return { emits: [["element-unrendered-children"], ["did-unrender"]] };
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
        // fallback: wait until after next paint (roughly 16ms) to pre-fetch
        requestIdleCb(cb, 17);
      }
    },
    startRendering: ({ didLoad }) => [
      { emit: ["will-update"] },
      didLoad ? { fireRenderEvent: [] } : { attemptLoad: [] },
    ],
    startUnrendering: ({ unrenderChildren }) => ({
      emits: [
        // even though these events are emitted synchronously, it's still
        // necessary to emit them in order, for listening parents to behave
        // correctly.
        ["will-update"],
        ["start-unrender", { detail: () => unrenderChildren([]) }],
      ],
    }),

    fireRenderEvent: (element, e?: Event) => {
      if (element.isActive) {
        const doRender = () =>
          element.renderChildren([
            element.persistContent
              ? element.templateContent
              : element.templateContent?.cloneNode(true),
          ]);
        if (!element.renderedOn || e) {
          return {
            emit: [
              "start-render",
              {
                detail: e
                  ? () => {
                      element.delayingPaint = false;
                    }
                  : doRender,
              },
            ],
          };
        } else {
          element.delayingPaint = true;
          doRender();
        }
      }
    },
  })
  .onPropChanged("renderedOn", ({ renderedOn, fireRenderEvent }, previous) => [
    previous.renderedOn && {
      removeListener: [previous.renderedOn, fireRenderEvent],
    },
    renderedOn && {
      addListener: [renderedOn, fireRenderEvent],
    },
  ])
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
  .onPromiseResolved("templatePromise", (_, result) => [
    {
      templateContent: result.templatePromise,
      templatePromise: null,
      isLoading: false,
      didLoad: true,
      isError: false,
    },
    { fireRenderEvent: [] },
  ])
  .onPromiseRejected("templatePromise", (_, result) => {
    if (result.templatePromise?.name !== "AbortError") {
      CommonLogger.error("error: ", result);
      return {
        templatePromise: null,
        isLoading: false,
        didLoad: false,
        isError: true,
        emit: ["error"],
      };
    } else {
      CommonLogger.debug("templatePromise was aborted");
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
  .onPropUnset("isActive", () => ({
    startUnrendering: [],
  }))
  .onPropSet("isActive", () => ({
    startRendering: [],
  }))
  .onEventDefault("start-unrender", (_, { detail }) => {
    detail();
  })
  .onEventDefault("start-render", (_, { detail }) => {
    detail();
  });
