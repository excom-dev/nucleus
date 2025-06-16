import { Nucleus } from "../../nucleus";
import { CommonLogger, replaceNonTemplateChildren } from "../index";
import { resolveTemplateContent } from "../index";

/*
 * RenderContentSuperClass is a Nucleus super class that handles rendering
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

export const RenderContentSuperClass = Nucleus({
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
    buildRef: "effector",
    templatePromise: "promise",
    templateContent: "element",
    renderChildren: "effector",
    unrenderChildren: "effector",
    startRendering: "effector",
    startUnrendering: "effector",
    abortRequest: "effector",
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
    startRendering: () => {
      return (
        !element.templatePromise && [
          { emit: ["will-update"] },
          {
            isLoading: true,
            didLoad: false,
            isError: false,
            templatePromise: resolveTemplateContent(
              element.buildRef(),
              element.templateRef ? undefined : element,
              { bypassCache: element.bypassCache }
            ),
          },
        ]
      );
    },
    startUnrendering: () => {
      return [
        {
          emit: ["will-update"],
        },
        {
          isLoading: false,
          didLoad: false,
          isError: false,
        },
        {
          emit: ["make-update", { detail: () => element.unrenderChildren([]) }],
        },
      ];
    },
    abortRequest: () => ({
      returns: element.templatePromise?.abort?.() || false,
      templatePromise: null,
    }),
  }))
  .onConnected(({ preFetch, isActive, startRendering }) => {
    if (["eager", ""].includes(preFetch as string) || isActive)
      return { startRendering: [] };
    else if (preFetch === "idle") {
      requestIdleCallback(() => {
        // this double-checks that `preFetch` was not removed in the meantime
        // Would use cancelIdleCallback, but it is not supported in Safari
        if (preFetch === "idle") {
          startRendering();
        }
      });
    }
  })
  .onPromiseResolved(
    "templatePromise",
    ({ persistContent, templateContent, renderChildren }, { newValue }) => [
      {
        templatePromise: null,
        templateContent: newValue,
        isLoading: false,
        didLoad: true,
        isError: false,
      },
      {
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
  .onPromiseRejected("templatePromise", (_, newValue) => {
    CommonLogger.error("error: ", newValue);
    return {
      templatePromise: null,
      isLoading: false,
      didLoad: false,
      isError: true,
      emit: ["error"],
    };
  })
  .onPromiseCancelled("templatePromise", () => [
    { abortRequest: [] },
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
