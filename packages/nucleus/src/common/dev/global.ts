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
    console.log(
      Array(nInternalInstance.debug.lockLevels.length)
        .map(() => "")
        .join("    "),
      nInternalInstance.debug.lockLevels[
        nInternalInstance.debug.lockLevels.length - 1
      ],
      "END (n-debug)",
      ` (remaining handlers: ${bm.queuedHandlers.length}) `
    );
    nInternalInstance.debug.lockLevels.pop();
  }
};
