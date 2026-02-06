import type { QuarkListenerConfig } from "./rule";
import { deref, QuarkLogger } from "./utils";
type CB = (arg: { element: HTMLElement; attribute: string }) => any;

export const observe = (
  host: HTMLElement | WeakRef<HTMLElement>,
  attributeFilter: string[],
  cb: CB,
  listenerConfig: QuarkListenerConfig
) => {
  listenerConfig.forEach(([element, eventName, listener]) => {
    deref(element)?.addEventListener(eventName, listener);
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
    const h = deref(host);
    if (!h) return QuarkLogger.error("Quark: Host not found");
    observer.observe(h, {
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
    deref(element)?.removeEventListener(eventName, listener);
  });
  observer?.disconnect?.();
};
