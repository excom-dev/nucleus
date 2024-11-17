// import { DiffDOM } from "diff-dom";
// const dd = new DiffDOM();
import { trackMutation, trackerHas } from "./mutation-tracker";
import { LOGGER } from "../common";

const hasElementNodes = (nodes?: NodeList): boolean =>
  (nodes?.length ?? 0) > 0 &&
  Array.from(nodes!).some((node) => node.constructor.name !== "Text");

export let OBSERVER: MutationObserver;
const OBSERVER_CBS = [];
window.OBSERVER_CBS = OBSERVER_CBS;

export const addObserver = (root: HTMLElement, cb: () => void) => {
  if (!OBSERVER) {
    OBSERVER = new MutationObserver(
      (mutationRecords) => {
        const callbacksToRun = [];
        LOGGER.info("dom mutated", mutationRecords);
        mutationRecords.forEach((record) => {
          const { type, attributeName, target } = record;
          if (type === "attributes") {
            const isTracked = trackerHas(target, attributeName);
            if (attributeName && isTracked) {
              trackMutation(target, attributeName, "remove");
            } else {
              OBSERVER_CBS.forEach(({root, callback}) => {
                if (root.contains(target) && !callbacksToRun.includes(callback)) {
                  callbacksToRun.push(callback);
                }
              });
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
                OBSERVER_CBS.forEach(({root, callback}) => {
                  if (root.contains(target) && !callbacksToRun.includes(callback)) {
                    callbacksToRun.push(callback);
                  }
                });
              }
            }
          }
        });
        console.log("callbacks to run", callbacksToRun);
        callbacksToRun.forEach((callback) => callback());
      }
    );
    OBSERVER.observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      // attributeFilter,
      attributeOldValue: true,
      characterData: false,
    });
  }
  OBSERVER_CBS.push({root, callback: cb});
};

export const removeObserver = (cb: () => void) => {
  OBSERVER_CBS.splice(
    OBSERVER_CBS.findIndex(({callback}) => callback === cb),
    1
  );
  if (!OBSERVER_CBS.length) {
    OBSERVER.disconnect();
    OBSERVER = null;
  }
};
