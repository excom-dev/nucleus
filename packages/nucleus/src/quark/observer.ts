type CB = (arg: { element: HTMLElement; attribute: string }) => any;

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
  host: HTMLElement,
  observer: MutationObserver,
  handlerMap: Record<string, EventListener>
) => {
  Object.entries(handlerMap).forEach(([event, handler]) => {
    host.getRootNode().removeEventListener(event, handler);
  });
  observer.disconnect();
};
