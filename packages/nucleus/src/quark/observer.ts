// import { DiffDOM } from "diff-dom";
// const dd = new DiffDOM();
import { trackMutation, trackerHas } from "./mutation-tracker";
import { LOGGER } from "../common";


const hasElementNodes = (nodes?: NodeList): boolean =>
  (nodes?.length ?? 0) > 0 &&
  Array.from(nodes!).some((node) => node.constructor.name !== "Text");


export const OBSERVER_MAP: Map<HTMLElement, MutationObserver> = new Map();

export const observeNode = (
  root: HTMLElement,
  cb: () => void
) => {
  if (!OBSERVER_MAP.has(root)) {
    OBSERVER_MAP.set(
      root,
      new MutationObserver((mutationRecords) => {
        LOGGER.info("dom mutated", mutationRecords);
        mutationRecords.forEach((record) => {
          const { type, attributeName, target } = record;
          if (type === "attributes") {
            const isTracked = trackerHas(target, attributeName);
            if (attributeName && isTracked) {
              trackMutation(target, attributeName, "remove");
            } else {
              cb();
            }
          } else if (type === "childList") {
            if (
              hasElementNodes(record.addedNodes) ||
              hasElementNodes(record.removedNodes)
            ) {
              const isTracked = trackerHas(target, "html");
              if (isTracked) {
                trackMutation(target, "html", "remove");
              } else {
                cb()
              };
            }
          }
        });
      })
    );
  }
  const observer = OBSERVER_MAP.get(root);
  observer?.observe(root, {
    // childList: true,
    // subtree: true,
    attributes: true,
    // attributeFilter,
    attributeOldValue: true,
    characterData: false,
  });
};

export const unobserveNode = (root: HTMLElement) => {
  const observer = OBSERVER_MAP.get(root);
  observer?.disconnect();
};