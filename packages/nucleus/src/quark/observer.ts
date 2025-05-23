// import { DiffDOM } from "diff-dom";
// const dd = new DiffDOM();
import { LOGGER } from "../common";

type CB = (arg: { element: HTMLElement; attribute: string }) => any;

type L = "MUTATION_OBSERVER" | "EVENT";
const TREE_LISTENER: L = "EVENT";

const hasElementNodes = (nodes?: NodeList): boolean =>
  (nodes?.length ?? 0) > 0 &&
  Array.from(nodes!).some((node) => node.constructor.name !== "Text");

export const observe = (
  host: HTMLElement,
  attributeFilter: string[],
  cb: CB,
  eventListener: EventListener
) => {
  if (TREE_LISTENER === "EVENT") {
    host.addEventListener("quark-render", eventListener);
    host.addEventListener("quark-render-self", eventListener);
  }
  const observer = new MutationObserver((mutationRecords: MutationRecord[]) => {
    LOGGER.info("dom mutated", mutationRecords);
    const validRecords = mutationRecords.filter((record) => {
      const { type, attributeName, target } = record;
      let validRecord = false;
      if (type === "attributes") {
        // const isTracked = trackerHas(target, attributeName);
        // if (attributeName && isTracked) {
        //   trackMutation(target, attributeName, "remove");
        // } else {
        cb({ element: target as HTMLElement, attribute: attributeName });
        // OBSERVER_CBS.forEach(({ root, callback }) => {
        //   if (root.contains(target)) {
        //     if (!callbacksToRun.includes(callback)) {
        //       callbacksToRun.push(callback);
        //     }
        validRecord = true;
        //   }
        // });
        // }
      } else if (type === "childList") {
        if (
          hasElementNodes(record.addedNodes) ||
          hasElementNodes(record.removedNodes)
        ) {
          // const isTracked = trackerHas(target, "html");
          // if (isTracked) {
          //   trackMutation(target, "html", "remove");
          // } else {
          cb({ element: target as HTMLElement, attribute: "childList" });
          // OBSERVER_CBS.forEach(({ root, callback }) => {
          //   if (root.contains(target)) {
          //     if (!callbacksToRun.includes(callback)) {
          //       callbacksToRun.push(callback);
          //     }
          validRecord = true;
          //   }
          // });
          // }
        }
      }
      if (validRecord) {
        return record;
      }
    });
  });
  observer.observe(host, {
    childList: TREE_LISTENER === "MUTATION_OBSERVER",
    subtree: true,
    attributes: true,
    attributeFilter,
    attributeOldValue: false,
    characterData: false,
  });
  return observer;
};

export const unobserve = (
  host: HTMLElement,
  observer: MutationObserver,
  eventListener: EventListener
) => {
  host.removeEventListener("quark-render", eventListener);
  host.removeEventListener("quark-render-self", eventListener);
  observer.disconnect();
};

function logRecords(validRecords) {
  const attrColors = [
    "color: white;",
    "color: #a7c6f9;",
    "color: white;",
    "color: #fba258;",
    "color: white;",
  ];
  validRecords
    .reduce((acc, r) => {
      // Reduce MutationRecord[] to [HTMLElement, MutationRecord[]][]
      const el = r.target as HTMLElement;
      if (el) {
        const existing = acc.find(([element]) => element === el);
        if (existing) {
          existing[1].push(r);
        } else {
          acc.push([el, [r]]);
        }
      }
      return acc;
    }, [])
    .forEach(([element, records]) => {
      const tag = element.localName;
      const id = element.id ? `#${element.id}` : "";
      const str = `    %c${tag}%c${id}`;
      let numOfAttrs = 0;
      const strToLog = Object.entries(element?._n_?.getAttrs?.() || {})
        .map(([key, value]) =>
          records.some((r) => r.attributeName === key) ? null : [key, value]
        )
        .filter(Boolean)
        .concat([[" - "]])
        .concat(
          records.map((r) =>
            r.type === "attributes" && r.attributeName
              ? [r.attributeName, element.getAttribute(r.attributeName)]
              : ["childList", ""]
          )
        )
        .reduce((acc, [key, value]) => {
          numOfAttrs++;
          acc +=
            key === " - "
              ? key
              : `%c[%c${key}%c=%c${
                  typeof value === "string" ? `"${value}"` : value
                }%c]`;
          return acc;
        }, str);
      console.log.apply(console, [
        strToLog,
        "color: #5b93ea;",
        "color: #e3723f;",
        ...Array(numOfAttrs - 1)
          .fill(0)
          .map((_) => attrColors)
          .reduce((acc, a) => acc.concat(a), []),
      ]);
    });
}
