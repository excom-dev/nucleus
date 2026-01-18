import { CommonLogger } from "@excom-dev/common/logger";

// TODO lost this typing
type NucleusInternal = any;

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

const DEBUG_STR = new URLSearchParams(window.location.search).get("nq-debug");
const elMatchesDebug = (el) => {
  // TODO temp hack until browser ext. with debugging
  if (DEBUG_STR) {
    return el.matches(DEBUG_STR);
  } else {
    return el.hasAttribute("n-debug") || false;
  }
};

export const setDebugLifecycleSignature = (
  fn: any,
  lifecycleName: string,
  nameArray: string[]
) => {
  fn._logSignature = `on${
    lifecycleName.charAt(0).toUpperCase() + lifecycleName.slice(1)
  }(${nameArray.map((name) => `"${name}"`).join(", ")})`;
};

export const setDebugMethodSignature = (fn: any, methodName: string) => {
  fn._logSignature = `${methodName}(...)`;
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
        .join("    ") +
        "%c" +
        lockLevelId +
        " %c" +
        element.localName +
        (opts?.trigger?._logSignature
          ? "." + opts?.trigger?._logSignature
          : ""),
      "color: gray;",
      "color: yellow;",
      "\n   ",
      nInternalInstance.debug!.effects[
        nInternalInstance.debug!.effects.length - 1
      ].effect,
      "    ",
      [
        {
          fnRef: [opts?.trigger],
          oldProps: bm.notifs,
          newProps: Object.fromEntries(
            Object.entries(bm.notifs).map(([key]) => [key, element[key]])
          ),
          queuedHandlers: [...bm.queuedHandlers],
        },
      ]
    );
  }
};

export const logLockEnd = (element: Element) => {
  const nInternalInstance = element?._n_?.ctr ? element._n_ : undefined;
  const shouldLog = nInternalInstance && elMatchesDebug(element);
  if (shouldLog) {
    initDebug(element);
    const lockLevelLength = nInternalInstance.debug!.lockLevels.length;
    const lockLevelId = nInternalInstance.debug!.lockLevels.pop();
    console.log(
      "%c" +
        Array(lockLevelLength)
          .map(() => "")
          .join("    ") +
        lockLevelId,
      "color: gray;"
    );
  }
};

export const warnNonDashedAttrs = (internalCtr: NucleusInternal["ctr"]) => {
  const getNonDashedAttrs = Object.values(internalCtr.builtConfig.props)
    // @ts-ignore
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
    // @ts-ignore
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
