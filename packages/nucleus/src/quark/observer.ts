// import { DiffDOM } from "diff-dom";
// const dd = new DiffDOM();
import { trackMutation, trackerHas } from "./mutation-tracker";
import { LOGGER } from "../common";

type L = "MUTATION_OBSERVER" | "EVENT";
const ATTRIBUTE_BLACKLIST = ["style", "quark-debug", "quark-data-hash"];
const TREE_LISTENER: L = "EVENT";

const hasElementNodes = (nodes?: NodeList): boolean =>
  (nodes?.length ?? 0) > 0 &&
  Array.from(nodes!).some((node) => node.constructor.name !== "Text");

export let OBSERVER: MutationObserver;
export let CB: ({
  element,
  type,
}: {
  element: HTMLElement;
  type: "childList" | "attributes";
  all?: boolean;
}) => any;
const listenToQuarkRender = (e: CustomEvent) => {
  console.log("QUARK: quark-render event", e);
  CB({ element: e.target as HTMLElement, type: "childList" });
};

const mutationObserverCallback = (mutationRecords: MutationRecord[]) => {
  console.log("QUARK: mutation observer running", mutationRecords);
  LOGGER.info("dom mutated", mutationRecords);
  const validRecords = mutationRecords.filter((record) => {
    const { type, attributeName, target } = record;
    let validRecord = false;
    if (type === "attributes" && !ATTRIBUTE_BLACKLIST.includes(attributeName)) {
      const isTracked = trackerHas(target, attributeName);
      if (attributeName && isTracked) {
        trackMutation(target, attributeName, "remove");
      } else {
        CB({ element: target as HTMLElement, type: "attributes" });
        // OBSERVER_CBS.forEach(({ root, callback }) => {
        //   if (root.contains(target)) {
        //     if (!callbacksToRun.includes(callback)) {
        //       callbacksToRun.push(callback);
        //     }
        validRecord = true;
        //   }
        // });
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
          CB({ element: target as HTMLElement, type: "childList" });
          // OBSERVER_CBS.forEach(({ root, callback }) => {
          //   if (root.contains(target)) {
          //     if (!callbacksToRun.includes(callback)) {
          //       callbacksToRun.push(callback);
          //     }
          validRecord = true;
          //   }
          // });
        }
      }
    }
    if (validRecord) {
      return record;
    }
  });
};

export const observe = (cb: typeof CB, attributeFilter: string[]) => {
  if (!OBSERVER) {
    if (TREE_LISTENER === "EVENT") {
      document.addEventListener("quark-render", listenToQuarkRender);
    }
    OBSERVER = new MutationObserver(mutationObserverCallback);
  }
  OBSERVER.disconnect();
  const leftOverRecords = OBSERVER.takeRecords();
  if (leftOverRecords.length) {
    mutationObserverCallback(leftOverRecords);
    console.log("QUARK: left over records", leftOverRecords);
  }
  OBSERVER.observe(document, {
    childList: TREE_LISTENER === "MUTATION_OBSERVER",
    subtree: true,
    attributes: true,
    attributeFilter,
    attributeOldValue: false,
    characterData: false,
  });
  if (!CB && cb) {
    CB = cb;
  }
};

export const unobserve = () => {
  document.removeEventListener("quark-render", listenToQuarkRender);
  OBSERVER.disconnect();
  OBSERVER = null;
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
      const strToLog = Object.entries(element?.getAttrs?.() || {})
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
