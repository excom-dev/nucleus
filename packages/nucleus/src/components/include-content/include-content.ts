import { bindParamsToString } from "../../common";
import { RenderContentBase } from "../../common/element-bases/render-content-base";

export const IncludeContent = RenderContentBase.extend({
  tag: "include-content",
  props: {
    // options
    idleLoad: "boolean",
    lazyLoad: "boolean",
    lazyUnload: "boolean",
    observerRoot: "string",
    observerRootMargin: "string",
    observerThreshold: "number",
    observerDelay: "number",
    // internal state
    observer: "object",
    determineActive: "effector",
    createObserver: "effector",
    destroyObserver: "effector",
  },
})
  .onConstructed((element) => ({
    getRef: () => ({
      returns: bindParamsToString(
        element.templateRef || "",
        "param",
        element.attributes
      ),
    }),
    determineActive: (entry: IntersectionObserverEntry) => {
      const isVisible = element.checkVisibility();
      if (
        isVisible &&
        entry.isIntersecting &&
        !element.isActive &&
        element.lazyLoad
      )
        return { isActive: true };
      else if (
        (!isVisible || !entry.isIntersecting) &&
        element.isActive &&
        element.lazyUnload
      )
        return { isActive: false };
    },
    createObserver: () => {
      if (!element.observer) {
        return {
          observer: watchElementWithIntersectionObserver(
            element,
            element.determineActive,
            {
              root: element.observerRoot
                ? document.querySelector(element.observerRoot)
                : null,
              // Defaults to -1px all the way around, so elements that are styled as
              // top: 100vh (or 100% or whatever) will not be considered visible
              rootMargin: element.observerRootMargin ?? "-1px -1px -1px -1px",
              threshold: element.observerThreshold ?? undefined,
              // intersection observer spec v2, typescript not updated yet
              // @ts-ignore
              delay: element.observerDelay ?? 0,
            }
          ),
        };
      }
    },
    destroyObserver: () => {
      if (element.observer) {
        element.observer.disconnect();
        return {
          observer: null,
        };
      }
    },
  }))
  .onPropSet("idleLoad", (el) => {
    if (!el.isActive) {
      requestIdleCallback(() => {
        // this double-checks that `idleLoad` was not removed in the meantime
        // Would use cancelIdleCallback, but it is not supported in Safari
        if (el.idleLoad) {
          el.isActive = true;
        }
      });
    }
  })
  .onPropSet(["lazyLoad", "lazyUnload"], () => ({ createObserver: [] }))
  /* kill listener if there's no need for it anymore */
  .onPropSet(
    "isActive",
    ({ lazyUnload }) =>
      !lazyUnload && {
        destroyObserver: [],
      }
  )
  .onPropUnset(
    "isActive",
    ({ lazyLoad }) => !lazyLoad && { destroyObserver: [] }
  )
  .onPropUnset(
    ["lazyLoad", "lazyUnload"],
    ({ lazyLoad, lazyUnload }) =>
      !lazyLoad &&
      !lazyUnload && {
        destroyObserver: [],
      }
  )
  .onDisconnected(() => ({ destroyObserver: [] }))
  .onConnected(
    ({ lazyLoad, lazyUnload, wasMounted }) =>
      // in the case where developer or framework removes node from tree then reconnects it later, the observer should be rebuilt
      wasMounted && (lazyLoad || lazyUnload) && { createObserver: [] }
  );

function watchElementWithIntersectionObserver(
  element: HTMLElement,
  callback: (entry: IntersectionObserverEntry) => void,
  options: IntersectionObserverInit = {}
) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(callback);
  }, options);
  observer.observe(element);
  return observer;
}
