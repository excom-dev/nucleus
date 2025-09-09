import { CommonLogger } from "../logger";
import type NucleusInternal from "../../nucleus/nucleus-internal";

declare global {
  interface Window {
    getElementProps: (element: Element) => Record<string, any>;
    debugElement: (element: Element) => Record<string, any>;
  }
  interface Element {
    _n_?: NucleusInternal;
  }
}

const initDebug = (element: Element) => {
  if (element._n_ && !element._n_?.debug) {
    element._n_.debug = {
      effects: [],
      lockLevels: [],
    };
  }
};

window.getElementProps = (element: Element) =>
  Object.fromEntries(
    Object.keys(element._n_?.ctr.runtimeConfig.props || {}).map((key) => [
      key,
      element[key],
    ])
  );

window.debugElement = (element: Element) => ({
  props: window.getElementProps(element),
  ...(element._n_?.debug || {}),
});

const elMatchesDebug = (el) => {
  // TODO temp hack until browser ext. with debugging
  const deb = window.location?.search?.includes("nq-debug");
  if (deb) {
    const debugStr = new URLSearchParams(window.location.search).get("nq-debug");
    return el.matches(debugStr);
  } else {
    return el.hasAttribute("n-debug") || false;
  }
};

export const logEffect = (
  element: Element,
  effect: Record<string, any>,
  opts?: any
) => {
  const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;
  const shouldLog = nInternalInstance && elMatchesDebug(element);
  // const shouldLog = nInternalInstance && true;
  if (shouldLog) {
    initDebug(element);
    const trace = new Error().stack?.split("\n").slice(2).join("\n") || "";
    nInternalInstance.debug!.effects.push({
      getTrace: () => trace,
      trigger: opts?.trigger,
      effect: { ...effect },
    });
  }
};

export const logLockStart = (element: Element, opts?: any) => {
  const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;
  const shouldLog = nInternalInstance && elMatchesDebug(element);
  if (shouldLog) {
    const lockLevelId = Math.random().toString().slice(2, 6);
    initDebug(element);
    const bm = nInternalInstance.batchManager;
    nInternalInstance.debug!.lockLevels.push(lockLevelId);
    console.log(
      Array(nInternalInstance.debug!.lockLevels.length)
        .map(() => "")
        .join("    "),
      lockLevelId,
      "START (n-debug)",
      [
        ...bm.handlers,
        ...nInternalInstance.ctr.runtimeConfig.lifecycles.event,
        ...nInternalInstance.ctr.runtimeConfig.lifecycles.eventDefault,
        ...nInternalInstance.ctr.runtimeConfig.lifecycles.broadcast,
        // @ts-ignore
      ].find((entries) => entries[1]?._effectorSrc === opts?.trigger)?.[0],
      [opts?.trigger],
      nInternalInstance.debug!.effects[
        nInternalInstance.debug!.effects.length - 1
      ].effect,
      bm.queuedHandlers.map((h) => h[0].join(",")),
      "  old vals:",
      bm.notifs,
      "  new vals:",
      Object.fromEntries(
        Object.entries(bm.notifs).map(([key]) => [key, element[key]])
      )
    );
  }
};

export const logLockEnd = (element: Element) => {
  const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;
  const shouldLog = nInternalInstance && elMatchesDebug(element);
  if (shouldLog) {
    initDebug(element);
    const bm = nInternalInstance.batchManager;
    const lockLevelLength = nInternalInstance.debug!.lockLevels.length;
    const lockLevelId = nInternalInstance.debug!.lockLevels.pop();
    console.log(
      Array(lockLevelLength)
        .map(() => "")
        .join("    "),
      lockLevelId,
      "END (n-debug)",
      `  remaining handlers:`,
      [...bm.queuedHandlers]
    );
  }
};

export const warnNonDashedAttrs = (internalCtr: NucleusInternal["ctr"]) => {
  const getNonDashedAttrs = Object.values(internalCtr.builtConfig.props)
    .map((p) => p.attr)
    .filter((attr) => attr && !attr.includes("-"));
  if (getNonDashedAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes contain dashes to prevent clashes with current or future native attributes. Element \`${
        internalCtr.builtConfig.tag
      }\` has configured these non-dashed attributes: ${getNonDashedAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const warnDataAndAriaAttrs = (internalCtr: NucleusInternal["ctr"]) => {
  const getDataAndAriaAttrs = Object.values(internalCtr.builtConfig.props)
    .map((p) => p.attr)
    .filter(
      (attr) => attr && (attr.startsWith("data-") || attr.startsWith("aria-"))
    );

  if (getDataAndAriaAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internalCtr.builtConfig.tag
      }\` has configured these attributes: ${getDataAndAriaAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

const dummyElement = document.createElement("div");
export const warnConflictingProp = (name: string) => {
  if (name in dummyElement) {
    CommonLogger.warn(
      `Overriding existing property "${name}". Hope you know what you're doing!`
    );
  }
};
