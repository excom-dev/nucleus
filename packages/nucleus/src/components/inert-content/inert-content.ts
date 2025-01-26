import { Nucleus } from "../../nucleus";
import { resolveTemplate } from "../../common";

export const InertContent = Nucleus({
  tag: "inert-content",
  props: {
    templateRef: "string",
    active: "boolean",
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
  // TODO: is this a real use case for protecting against memory leaks? Or am i committing the root of all evil?
  // .onPropSet("observer", ({ observer }) => {
  //   if (observer) {
  //     observer?.disconnect();
  //     return {
  //       observer: null,
  //     };
  //   }
  // })
  .onPropSet("active", async (element) => {
    // TODO add config to fetch template from URL rather than just inline
    const { templateRef } = element;
    const content = await resolveTemplate(
      templateRef || ":scope > template",
      templateRef ? undefined : element
    );
    if (content) {
      return {
        appendChild: [content],
        emit: ["quark-render", { bubbles: true }],
      };
    }
  })
  // in theory, the opposite lifecycle logic should also exist: .onPropUnset("active", if !lazyLoad) destroy observer
  // but this doesn't seem like a real use case
  .onPropSet("active", ({ lazyUnload, observer }) => {
    if (observer && !lazyUnload) {
      observer.disconnect();
      return {
        observer: null,
      };
    }
  })
  .onPropUnset("active", (element) => {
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
  return vertInView && horInView;
}

function createObserver(element) {
  return watchElementWithIntersectionObserver(element, visibilityCb, {
    root: element.observerRoot
      ? document.querySelector(element.observerRoot)
      : undefined,
    rootMargin: element.observerRootMargin ?? undefined,
    threshold: element.observerThreshold ?? 1,
    // intersection observer spec v2, typescript not updated yet
    // @ts-ignore
    delay: element.observerDelay ?? 100,
  });
}

function visibilityCb(element, entry) {
  // TODO this results in infinite loop when element is partly on screen and lazy unload and load are true
  // console.log(entry);
  const isVisible = elementIsVisible(element);
  if (isVisible && entry.isIntersecting && !element.active && element.lazyLoad)
    element.active = true;
  else if (
    (!isVisible || !entry.isIntersecting) &&
    element.active &&
    element.lazyUnload
  )
    element.active = false;
}
