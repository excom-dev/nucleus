import type { QuarkListenerConfig } from "./rule";
type CB = (arg: { element: HTMLElement; attribute: string }) => any;

export const observe = (
  host: HTMLElement,
  attributeFilter: string[],
  cb: CB,
  listenerConfig: QuarkListenerConfig
) => {
  listenerConfig.forEach(([element, eventName, listener]) => {
    element.addEventListener(eventName, listener);
  });
  const observer = new MutationObserver((mutationRecords: MutationRecord[]) => {
    mutationRecords.forEach((record) => {
      const { type, attributeName, target } = record;
      if (type === "attributes" && attributeName) {
        cb({ element: target as HTMLElement, attribute: attributeName });
      }
    });
  });
  if (attributeFilter.length > 0) {
    observer.observe(host, {
      childList: false,
      subtree: true,
      attributes: true,
      attributeFilter,
      attributeOldValue: false,
      characterData: false,
    });
  }
  return observer;
};

export const unobserve = (
  observer: MutationObserver | null,
  listenerConfig: QuarkListenerConfig
) => {
  listenerConfig.forEach(([element, eventName, listener]) => {
    element.removeEventListener(eventName, listener);
  });
  observer?.disconnect?.();
};
