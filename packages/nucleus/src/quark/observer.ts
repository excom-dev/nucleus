import { LOGGER } from "../common";

type CB = (arg: { element: HTMLElement; attribute: string }) => any;

window.attrTriggers = [];

export const observe = (
  host: HTMLElement,
  attributeFilter: string[],
  cb: CB,
  handlerMap: Record<string, EventListener>
) => {
  Object.entries(handlerMap).forEach(([event, handler]) => {
    host.getRootNode().addEventListener(event, handler);
  });
  const observer = new MutationObserver((mutationRecords: MutationRecord[]) => {
    LOGGER.info("dom mutated", mutationRecords);
    mutationRecords.forEach((record) => {
      const { type, attributeName, target } = record;
      if (type === "attributes") {
        attrTriggers.push({[attributeName]: target});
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
  host: HTMLElement,
  observer: MutationObserver,
  handlerMap: Record<string, EventListener>
) => {
  Object.entries(handlerMap).forEach(([event, handler]) => {
    host.getRootNode().removeEventListener(event, handler);
  });
  observer.disconnect();
};

setInterval(() => {
  LOGGER.info(`MutationObserver attribute triggers: ${attrTriggers.length}`);
}, 2000);
