import { Nucleus } from "../../nucleus";
import { resolveTemplateContent } from "../../common";

export const InertContent = Nucleus({
  tag: "inert-content",
  props: {
    templateRef: "string",
    isActive: "boolean",
    idleLoad: "boolean",
    lazyLoad: "boolean",
    lazyUnload: "boolean",
    observer: "object",
    observerRoot: "string",
    observerRootMargin: "string",
    observerThreshold: "number",
    observerDelay: "number",
  },
})
  .onPropSet(["lazyLoad", "lazyUnload"], (element) => {
    // TODO infinite loop when element is partly on screen
    if (!element.observer) {
      return {
        observer: createObserver(element),
      };
    }
  })
  .onPropUnset(
    ["lazyLoad", "lazyUnload"],
    ({ lazyLoad, lazyUnload, observer }) => {
      if (observer && !lazyLoad && !lazyUnload) {
        observer.disconnect();
        return {
          observer: null,
        };
      }
    }
  )
  .onPropSet("idleLoad", (el) => {
    requestIdleCallback(() => {
      // this double-checks that `idleLoad` was not removed in the meantime
      // Would use cancelIdleCallback, but it is not supported in Safari
      if (el.idleLoad) {
        el.isActive = true;
      }
    });
  })
  .onPropSet("isActive", async (element) => {
    // TODO add prop to config if template should be loaded prior to render (eager or idle)
    const { templateRef } = element;
    const content = await resolveTemplateContent(
      templateRef || ":scope > template",
      templateRef ? undefined : element
    );
    if (content) {
      return {
        appendChild: [content],
        emit: ["quark-render"],
      };
    }
  })
  // kill listener if there's no need for it anymore
  .onPropSet("isActive", ({ lazyUnload, observer }) => {
    if (observer && !lazyUnload) {
      observer.disconnect();
      return {
        observer: null,
      };
    }
  })
  // kill listener if there's no need for it anymore
  .onPropUnset("isActive", ({ lazyLoad, observer }) => {
    if (observer && !lazyLoad) {
      observer.disconnect();
      return {
        observer: null,
      };
    }
  })
  .onPropUnset("isActive", (element) => {
    const content = element.querySelectorAll(":scope > :not(template)");
    if (content?.length) {
      return [...content].map((node) => ({
        removeChild: [node],
      }));
    }
  })
  // destroy intersection observer
  .onDisconnected(({ observer }) => {
    if (observer) {
      observer.disconnect();
      return {
        observer: null,
      };
    }
  })
  // in the case where developer or framework removes node from tree then reconnects it later, the observer should be rebuilt
  .onConnected((element) => {
    const { observer, lazyLoad, lazyUnload } = element;
    if (!observer && (lazyLoad || lazyUnload)) {
      return {
        observer: createObserver(element),
      };
    }
  });
// this function watches an element and triggers a callback when it enters the viewport
function watchElementWithIntersectionObserver(
  element: HTMLElement,
  callback: (element: HTMLElement, entry: IntersectionObserverEntry) => void,
  options: IntersectionObserverInit = {}
) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      callback(element, entry);
    });
  }, options);
  observer.observe(element);
  return observer;
}

function elementIsVisible(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const windowHeight =
    window.innerHeight || document.documentElement.clientHeight;
  const windowWidth = window.innerWidth || document.documentElement.clientWidth;
  const vertInView = rect.top <= windowHeight && rect.top + rect.height >= 0;
  const horInView = rect.left <= windowWidth && rect.left + rect.width >= 0;
  return element.checkVisibility() && vertInView && horInView;
}

function createObserver(element) {
  return watchElementWithIntersectionObserver(element, visibilityCb, {
    root: element.observerRoot
      ? document.querySelector(element.observerRoot)
      : undefined,
    rootMargin: element.observerRootMargin ?? undefined,
    threshold: element.observerThreshold ?? undefined,
    // intersection observer spec v2, typescript not updated yet
    // @ts-ignore
    delay: element.observerDelay ?? 20,
  });
}

function visibilityCb(element, entry) {
  // TODO this results in infinite loop when element is partly on screen and lazy unload and load are true
  // console.log(entry);
  const isVisible = elementIsVisible(element);
  if (
    isVisible &&
    entry.isIntersecting &&
    !element.isActive &&
    element.lazyLoad
  )
    element.isActive = true;
  else if (
    (!isVisible || !entry.isIntersecting) &&
    element.isActive &&
    element.lazyUnload
  )
    element.isActive = false;
}
