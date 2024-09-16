import { Nuke } from "../../nucleus";

export const InertContent = Nuke({
  tag: "inert-content",
  props: {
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
  .onPropSet(["lazyLoad", "lazyUnload"], (self) => {
    // TODO infinite loop when element is partly on screen
    console.log(visibilityCb);
    if (!self.observer) {
      return {
        observer: createObserver(self),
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
  .onPropSet("active", (self) => {
    // TODO add config to fetch template from URL rather than just inline
    const template = self.querySelector("template");
    const content = template?.content.cloneNode(true);
    if (content) {
      return {
        appendChild: [content.cloneNode(true) as HTMLTemplateElement],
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
  .onPropUnset("active", (self) => {
    const content = self.querySelector(":not(template)");
    if (content) {
      return {
        removeChild: [content],
      };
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
  .onConnected(({ observer, lazyLoad, lazyUnload }) => {
    if (!observer && (lazyLoad || lazyUnload)) {
      return {
        observer: createObserver(self),
      };
    }
  });

// this function watches an element and triggers a callback when it enters the viewport
function watchElementWithIntersectionObserver(
  element: HTMLElement,
  callback: (entry: IntersectionObserverEntry) => void,
  options: IntersectionObserverInit = {}
) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      callback(entry);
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

function createObserver(self) {
  return watchElementWithIntersectionObserver(self, visibilityCb, {
    root: self.observerRoot
      ? document.querySelector(self.observerRoot)
      : undefined,
    rootMargin: self.observerRootMargin ?? undefined,
    threshold: self.observerThreshold ?? 1,
    // intersection observer spec v2, typescript not updated yet
    // @ts-ignore
    delay: self.observerDelay ?? 100,
  });
}

function visibilityCb(entry) {
  // TODO this results in infinite loop when element is partly on screen and lazy unload and load are true
  // console.log(entry);
  // const isVisible = elementIsVisible(self);
  if (entry.isIntersecting && !self.active && self.lazyLoad)
    return {
      active: true,
    };
  else if (!entry.isIntersecting && self.active && self.lazyUnload)
    return {
      active: false,
    };
}
