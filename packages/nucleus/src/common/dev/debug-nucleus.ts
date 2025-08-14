import { CommonLogger } from "../logger";

const initDebug = (element: Element) => {
  if (!element._n_.debug) {
    element._n_.debug = {
      instructions: [],
      lockLevels: [],
    };
  }
};

window.getElementProps = (element: Element) =>
  Object.fromEntries(
    Object.keys(element._n_.internalConstructor.config.props).map((key) => [
      key,
      element[key],
    ])
  );

window.debugElement = (element: Element) => ({
  props: window.getElementProps(element),
  ...(element._n_.debug || {}),
});

export const logInstruction = (
  element: Element,
  instruction: Record<string, any>,
  opts?: any
) => {
  const nInternalInstance = element?._n_?.internalConstructor
    ? element._n_
    : undefined;
  const shouldLog = nInternalInstance && element.hasAttribute("n-debug");
  // const shouldLog = nInternalInstance && true;
  if (shouldLog) {
    initDebug(element);
    const trace = new Error().stack?.split("\n").slice(2).join("\n") || "";
    nInternalInstance.debug.instructions.push({
      getTrace: () => trace,
      trigger: opts?.trigger,
      instruction: { ...instruction },
    });
  }
};

export const logLockStart = (element: Element, opts?: any) => {
  const lockLevelId = Math.random().toString().slice(2, 6);
  const nInternalInstance = element?._n_?.internalConstructor
    ? element._n_
    : undefined;
  const shouldLog = nInternalInstance && element.hasAttribute("n-debug");
  if (shouldLog) {
    initDebug(element);
    const bm = nInternalInstance.batchManager;
    nInternalInstance.debug.lockLevels.push(lockLevelId);
    console.log(
      Array(nInternalInstance.debug.lockLevels.length)
        .map(() => "")
        .join("    "),
      lockLevelId,
      "START (n-debug)",
      [
        ...bm.handlers,
        ...nInternalInstance.internalConstructor.eventCallbacks,
        ...nInternalInstance.internalConstructor.eventDefaultCallbacks,
        ...nInternalInstance.internalConstructor.broadcastCallbacks,
      ].find((entries) => entries[1]?._effectorSrc === opts?.trigger)?.[0],
      [opts?.trigger],
      nInternalInstance.debug.instructions[
        nInternalInstance.debug.instructions.length - 1
      ].instruction,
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
  const nInternalInstance = element?._n_?.internalConstructor
    ? element._n_
    : undefined;
  const shouldLog = nInternalInstance && element.hasAttribute("n-debug");
  if (shouldLog) {
    initDebug(element);
    const bm = nInternalInstance.batchManager;
    const lockLevelLength = nInternalInstance.debug.lockLevels.length;
    const lockLevelId = nInternalInstance.debug.lockLevels.pop();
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

export const warnNonDashedAttrs = (internal) => {
  const getNonDashedAttrs = Object.values(internal.builtConfig.props)
    // @ts-ignore
    .map((p) => p.attr)
    .filter((attr) => attr && !attr.includes("-"));
  if (getNonDashedAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes contain dashes to prevent clashes with current or future native attributes. Element \`${
        internal.builtConfig.tag
      }\` has configured these non-dashed attributes: ${getNonDashedAttrs
        .map((f) => `[${f}]`)
        .join(", ")}.`
    );
  }
};

export const warnDataAndAriaAttrs = (internal) => {
  const getDataAndAriaAttrs = Object.values(internal.builtConfig.props)
    // @ts-ignore
    .map((p) => p.attr)
    .filter(
      (attr) => attr && (attr.startsWith("data-") || attr.startsWith("aria-"))
    );

  if (getDataAndAriaAttrs.length > 0) {
    CommonLogger.warn(
      `Nucleus warning: It is recommended that custom attributes do not start with \`data-\` or \`aria-\` to prevent unexpected behavior on those attributes getters/setters/serialization. Element \`${
        internal.builtConfig.tag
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
