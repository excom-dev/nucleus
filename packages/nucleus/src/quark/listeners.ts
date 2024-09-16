import type { QuarkHtmlElement, UtilFn, QuarkOptions } from "./types";
import { resolveVariable } from "./variables";

interface ContextListener {
  element: QuarkHtmlElement;
  hash: string;
  eventType: string;
}

const initSet = ({ element, hash, eventType }: ContextListener) => {
  if (!element.__quark_listeners__) {
    element.__quark_listeners__ = {};
  }
  if (!element.__quark_listeners__?.[hash]) {
    element.__quark_listeners__[hash] = {};
  }
  if (!element.__quark_listeners__?.[hash]?.[eventType]) {
    element.__quark_listeners__[hash][eventType] = new Set();
  }
  // TODO: global tracker to clean up listeners on Quark.unregister()
  // above: const GLOBAL_TRACKER = new Map<string, Map<HTMLElement, Set<UtilFn>>>()
  // if (!GLOBAL_TRACKER.has(hash)) {
  //   GLOBAL_TRACKER.set(hash, new Map());
  // }
  // const set = element.__quark_listeners__[hash][eventType];
  // if (!GLOBAL_TRACKER.get(hash)?.has(set)) {
  //   GLOBAL_TRACKER.get(hash)?.add(set);
  // }
};

const getSet = ({ element, hash, eventType }: ContextListener) =>
  element.__quark_listeners__?.[hash]?.[eventType]!;

export const removeListener = ({
  element,
  hash,
  eventType,
  fn,
  set,
}: ContextListener & {
  fn: UtilFn;
  set: Set<UtilFn>;
}) => {
  set.delete(fn);
  element.removeEventListener(eventType, fn);
};

export const addListener = ({
  element,
  hash,
  eventType,
  fn,
  set,
}: ContextListener & {
  fn: UtilFn;
  set: Set<UtilFn>;
}) => {
  set.add(fn);
  element.addEventListener(eventType, fn);
};

export const removeAllListeners = ({
  element,
  hash,
  eventType,
}: ContextListener) => {
  initSet({ element, hash, eventType });
  const set = getSet({ element, hash, eventType });
  Array.from(set).forEach((fn) =>
    removeListener({ element, hash, eventType, fn, set })
  );
};

export const addAllListeners = ({
  host,
  element,
  hash,
  eventType,
  fnList,
  options,
}: ContextListener & {
  host: HTMLElement;
  fnList: string;
  options: QuarkOptions;
}) => {
  initSet({ element, hash, eventType });
  fnList.split(",").forEach((_fn) => {
    const fnName = _fn.trim();
    const shouldRemove = fnName.startsWith("-");
    const name = fnName.replace(/[-]/g, "");
    const fn = resolveVariable({ host, element, variable: name, options });
    const set = getSet({ element, hash, eventType });
    if (set.has(fn) && shouldRemove) {
      removeListener({ element, hash, eventType, fn, set });
    } else if (fn && !set.has(fn) && !shouldRemove) {
      addListener({ element, hash, eventType, fn, set });
    }
  });
};

export const setListener = ({
  host,
  element,
  hash,
  eventType,
  fnList,
  options,
}: ContextListener & {
  host: HTMLElement;
  fnList: string | null;
  options: QuarkOptions;
}) => {
  if (fnList === null) {
    // remove all listeners
    removeAllListeners({ element, hash, eventType });
  } else {
    addAllListeners({ host, element, hash, eventType, fnList, options });
  }
};
