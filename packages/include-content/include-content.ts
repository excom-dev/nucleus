import { Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { requestIdleCb } from "@excom-dev/uikit-shims";
import { bindParamsToString } from "@excom-dev/uikit-utils";

export const IncludeContent = Nucleus.compose([
  RenderableElement,
  Nucleus({
    tag: "include-content",
    props: {
      // options
      idleLoad: Boolean,
      lazyLoad: Boolean,
      lazyUnload: Boolean,
      observerRoot: String,
      observerRootMargin: String,
      observerThreshold: Number,
      observerDelay: Number,
      // private state
      observer: IntersectionObserver,
    },
  }),
])
  .defineMethods({
    getRef: ({ templateRef, attributes }) => ({
      returns: bindParamsToString(templateRef || "", "param", attributes),
    }),
    determineActive: (element, entry: IntersectionObserverEntry) => {
      const isVisible = element.checkVisibility
        ? element.checkVisibility()
        : true;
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
    createObserver: (element) => {
      if (!element.observer) {
        return {
          observer: watchElementWithIntersectionObserver(
            element,
            // @ts-ignore TODO defineMethods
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
              delay: element.observerDelay ?? 0,
            }
          ),
        };
      }
    },
    destroyObserver: ({ observer }) => {
      if (observer) {
        observer.disconnect();
        return {
          observer: null,
        };
      }
    },
  })
  .onPropSet("idleLoad", (el) => {
    if (!el.isActive) {
      const cb = () => {
        // this double-checks that `idleLoad` was not removed in the meantime
        // Would use cancelIdleCallback, but it is not supported in Safari
        if (el.idleLoad) {
          el.isActive = true;
        }
      };
      // fallback: wait until after next paint (roughly 16ms) to load
      requestIdleCb(cb, 17);
    }
  })
  .onPropChanged(["lazyLoad", "lazyUnload"], ({ lazyLoad, lazyUnload }) =>
    lazyLoad || lazyUnload ? { createObserver: [] } : { destroyObserver: [] }
  )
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
  .onDisconnected(() => ({ destroyObserver: [] }))
  .onConnected(
    ({ lazyLoad, lazyUnload, wasMounted }) =>
      // in the case where developer or framework removes node from tree then reconnects it later, the observer should be rebuilt
      wasMounted && (lazyLoad || lazyUnload) && { createObserver: [] }
  );

function watchElementWithIntersectionObserver(
  element: HTMLElement,
  callback: (entry: IntersectionObserverEntry) => void,
  // TODO: adding type `IntersectionObserverInit` here causes a circular dependency...?
  options = {}
) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(callback);
  }, options);
  observer.observe(element);
  return observer;
}
