import {
  CommonLogger,
  replaceNonTemplateChildren,
  resolveTemplateContent,
} from "../index";
import { AbortControllerBase } from "./abort-controller-base";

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
 * - This super class provides many events and state properties for the subclasses to hook into. It even provides the renderCallback in the make-update event, so listeners can preventDefault() and call it at their own discretion.
 */

export const RenderContentBase = AbortControllerBase.extend({
  tag: "noop-tag",
  events: {
    ["will-update"]: {
      prefixWithTag: true,
    },
    ["make-update"]: {
      prefixWithTag: true,
    },
    error: {
      prefixWithTag: true,
    },
  },
  props: {
    // options
    templateRef: "string",
    bypassCache: "boolean",
    // this option will keep the same children in memory from previous renders
    persistContent: "boolean",
    // eager | idle | lazy - lazy is default. will only fetch when needed.
    preFetch: "string",
    // options and external state
    isActive: "boolean",
    // external state
    isLoading: "boolean",
    didLoad: "boolean",
    isError: "boolean",
    // internal state
    templatePromise: "promise",
    templateContent: "element",
    renderChildren: "effector",
    unrenderChildren: "effector",
    startLoading: "effector",
    attemptPreFetch: "effector",
    startRendering: "effector",
    startUnrendering: "effector",
    getRef: "effector",
  },
})
  .onConstructed((element) => ({
    renderChildren: (children: Node[] = []) => {
      if (replaceNonTemplateChildren(element, children)) {
        return { emit: ["element-rendered-children"] };
      }
    },
    unrenderChildren: (children: Node[] = []) => {
      if (replaceNonTemplateChildren(element, children)) {
        return { emit: ["element-unrendered-children"] };
      }
    },
    startLoading: () => {
      const { templateRef, templatePromise, bypassCache, abortController } =
        element;
      return [
        !templatePromise && {
          isLoading: true,
          isError: false,
          templatePromise: resolveTemplateContent(
            templateRef ? element.getRef?.() : ":scope > template",
            templateRef ? undefined : element,
            {
              bypassCache: bypassCache,
              reqInit: { signal: abortController.signal },
            }
          ),
        },
      ];
    },
    attemptPreFetch: () => {
      const { preFetch, isActive, startLoading } = element;
      if (["eager", ""].includes(preFetch as string) || isActive)
        return { startLoading: [] };
      else if (preFetch === "idle") {
        requestIdleCallback(() => {
          // this double-checks that `preFetch` was not changed in the meantime
          // Would use cancelIdleCallback, but it is not supported in Safari
          if (preFetch === "idle") {
            startLoading();
          }
        });
      }
    },
    startRendering: () => [{ emit: ["will-update"] }, { startLoading: [] }],
    startUnrendering: () => [
      {
        emits: [
          // even though these events are emitted synchronously, it's still
          // necessary to emit them in order, for listening parents to behave
          // correctly.
          ["will-update"],
          ["make-update", { detail: () => element.unrenderChildren([]) }],
        ],
      },
    ],
  }))
  .onConnected(() => ({
    // Nucleus will invoke this onConnected() callback before connectedCallback() if the element
    // is constructed and connected in the same tick, such as when element simply exists in HTML.
    // therefore, this will eagerly load the template as soon as possible if set to preFetch="eager"
    attemptPreFetch: [],
  }))
  .onPropSet("preFetch", () => ({
    attemptPreFetch: [],
  }))
  // if templateRef was already set, but updates, cancel existing request
  // (will noop if there is no request) and attempt to set a new one
  .onPropSet(
    "templateRef",
    ({ templateRef, isActive }, { oldValue }) =>
      templateRef &&
      oldValue && [
        { cancelPromise: ["templatePromise"] },
        // if isActive, start loading immediately, otherwise attempt pre-fetch
        isActive ? { startLoading: [] } : { attemptPreFetch: [] },
      ]
  )
  // if templateRef is removed, cancel existing request (will noop if there is no request)
  .onPropUnset("templateRef", () => ({ cancelPromise: ["templatePromise"] }))
  .onPromiseResolved(
    "templatePromise",
    (
      { persistContent, templateContent, renderChildren, isActive },
      { newValue }
    ) => [
      {
        templatePromise: null,
        templateContent: newValue,
        isLoading: false,
        didLoad: true,
        isError: false,
      },
      isActive && {
        emit: [
          "make-update",
          {
            detail: () =>
              renderChildren([
                persistContent ? templateContent : newValue.cloneNode(true),
              ]),
          },
        ],
      },
    ]
  )
  .onPromiseRejected("templatePromise", (_, { newValue }) => {
    if (newValue?.name !== "AbortError") {
      CommonLogger.error("error: ", newValue);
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
  .onEventDefault("make-update", ({ detail }) => {
    detail();
  });
