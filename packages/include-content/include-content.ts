import { Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { requestIdleCb } from "@excom-dev/uikit-shims";

/**
 * Composable building block for including template content on demand.
 * Resolves a `<template>` (via the inherited `template-ref`), then
 * activates rendering eagerly, on idle, on viewport intersection, or any
 * combination — without forcing consumers to write their own
 * IntersectionObserver / `requestIdleCallback` glue.
 *
 * `include-content` does not own an opinion about *what* the template
 * contains: any HTML works, including remote fragments fetched via
 * `template-ref="…url…"`. Combine with `lazy-load` to defer offscreen
 * sections, `lazy-unload` to release them again when scrolled away, or
 * `idle-load` to backfill non-critical content after first paint.
 *
 * @example
 * <!-- Defer rendering until scrolled near the viewport -->
 * <include-content lazy-load>
 *   <template>
 *     <heavy-widget></heavy-widget>
 *   </template>
 * </include-content>
 *
 * @example
 * <!-- Stream a remote HTML fragment after the page is idle -->
 * <include-content idle-load template-ref="/fragments/footer.html">
 * </include-content>
 *
 * @child template - The source template whose content is rendered when active. Required unless `template-ref` resolves to something other than a child `<template>`.
 */
export const IncludeContent = Nucleus.compose([
  RenderableElement,
  Nucleus({
    tag: "include-content",
    props: {
      /**
       * @option
       * When set and the element is not already active, schedules a
       * one-shot activation via `requestIdleCallback` (with a short
       * timeout fallback). Useful for non-critical content that should
       * be loaded after first paint without blocking it.
       */
      idleLoad: Boolean,
      /**
       * @option
       * When set, the element only activates once it intersects the
       * viewport (or the configured `observer-root`). Pairs with
       * `lazy-unload` to release the rendered subtree again on exit.
       */
      lazyLoad: Boolean,
      /**
       * @option
       * When set, the element deactivates (and unrenders) as soon as it
       * leaves the viewport / `observer-root`. Combine with `lazy-load`
       * for full virtualization, or with eager activation to clean up
       * after a first render.
       */
      lazyUnload: Boolean,
      /**
       * @option
       * CSS selector for the IntersectionObserver root. Defaults to the
       * viewport when unset. Resolved with `document.querySelector` at
       * observer creation time.
       */
      observerRoot: String,
      /**
       * @option
       * Forwarded to `IntersectionObserverInit.rootMargin`. Defaults to
       * `"-1px -1px -1px -1px"` so elements positioned exactly at the
       * viewport edge (e.g. via `top: 100vh`) are not considered visible
       * until they actually scroll in.
       */
      observerRootMargin: String,
      /**
       * @option
       * Forwarded to `IntersectionObserverInit.threshold`. Use a value
       * between `0` and `1` to require a fraction of the element to be
       * visible before activating.
       */
      observerThreshold: Number,
      /**
       * @option
       * Forwarded to `IntersectionObserverInit.delay` (Intersection
       * Observer v2). Browsers that don't implement v2 ignore it.
       */
      observerDelay: Number,
      // private state
      observer: IntersectionObserver,
    },
  }),
])
  .defineMethods({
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
  /* kill observer if there's no need for it anymore */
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
