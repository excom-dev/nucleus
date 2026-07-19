/**
 * Nucleusstack DevTools probe — React-style global hook.
 *
 * Always shipped. Dormant until something installs
 * `globalThis.__NUCLEUSSTACK_DEVTOOLS_HOOK__` (Chrome extension at
 * `document_start`, or `attachDevtools()` for tests / late attach).
 *
 * Publications use a hierarchical token path + metadata bag:
 *   publicize(["nucleus", "constructed"], { weakElement, tag })
 *   publicize(["quark", "rule", "run"], { … })   // future
 *
 * Subscribers mirror that shape via `hook.publicize(path, meta)`.
 *
 * Memory rules:
 * - This module stores no element references.
 * - Payloads crossing the boundary use WeakRef + primitives only.
 * - `inspect()` snapshots on demand; callers must not retain the live element.
 */

export const NUCLEUSSTACK_DEVTOOLS_HOOK_KEY = "__NUCLEUSSTACK_DEVTOOLS_HOOK__";
/** @deprecated Use `NUCLEUSSTACK_DEVTOOLS_HOOK_KEY`. */
export const NUCLEUS_DEVTOOLS_HOOK_KEY = NUCLEUSSTACK_DEVTOOLS_HOOK_KEY;
export const NUCLEUSSTACK_DEVTOOLS_HOOK_VERSION = 1 as const;

/** Hierarchical identifying tokens, e.g. `["nucleus", "constructed"]`. */
export type PublicizePath = readonly string[];

/**
 * Publication metadata. Callers should pass WeakRef + primitives only —
 * never hard element / instance references.
 */
export type PublicizeMeta = Record<string, unknown>;

export type NucleusInspectSnapshot = {
  tag: string;
  id: string | null;
  isMounted: boolean;
  wasMounted: boolean;
  isMoving: boolean;
  isAdopted: boolean;
  propNames: string[];
  /** Primitive-safe prop values. Element/object refs are tagged, not retained. */
  props: Record<string, unknown>;
};

export type NucleusRenderer = {
  version: typeof NUCLEUSSTACK_DEVTOOLS_HOOK_VERSION;
  walkRoot: () => Element;
  isNucleusElement: (el: Element) => boolean;
  inspect: (el: Element) => NucleusInspectSnapshot | null;
};

/**
 * Global hook installed by a DevTools consumer.
 * `publicize` mirrors the producer API: same `(path, meta)` signature.
 */
export type DevtoolsHook = {
  version: typeof NUCLEUSSTACK_DEVTOOLS_HOOK_VERSION;
  inject?: (renderer: NucleusRenderer) => void;
  publicize?: (path: PublicizePath, meta: PublicizeMeta) => void;
};

/** @deprecated Use `DevtoolsHook`. */
export type NucleusDevtoolsHook = DevtoolsHook;

declare global {
  var __NUCLEUSSTACK_DEVTOOLS_HOOK__: DevtoolsHook | undefined;
}

let didInject = false;

export const getDevtoolsHook = (): DevtoolsHook | undefined =>
  (globalThis as any)[NUCLEUSSTACK_DEVTOOLS_HOOK_KEY] as
    | DevtoolsHook
    | undefined;

/**
 * Prefix / wildcard match for subscriber filtering.
 * `["nucleus"]` matches `["nucleus", "constructed"]`.
 * `"*"` matches any single token at that position.
 */
export const pathMatches = (
  path: PublicizePath,
  pattern: PublicizePath
): boolean =>
  pattern.length <= path.length &&
  pattern.every((token, i) => token === "*" || token === path[i]);

/**
 * Deep JSON-safe clone for DevTools payloads. Uses JSON.stringify so only
 * plain data crosses into the extension (avoids cross-realm Object pitfalls).
 * Non-POJOs (Promise, Map, …) become `{ $constructor: "Promise" }`.
 */
export const toJsonSafe = (value: unknown): unknown => {
  const seen = new WeakSet<object>();
  try {
    return JSON.parse(
      JSON.stringify(value, (_key, v) => {
        if (typeof v === "function") {
          return { $constructor: "Function" };
        }
        if (typeof v === "bigint") return String(v);
        if (typeof v === "symbol") return String(v);
        if (v instanceof WeakRef) {
          const deref = v.deref();
          return deref === undefined ? null : deref;
        }
        if (v instanceof Node) {
          return {
            $node: (v as Element).localName ?? v.nodeName,
            id: (v as Element).id || null,
          };
        }
        if (v && typeof v === "object") {
          if (seen.has(v as object)) return { $constructor: "Circular" };
          if (!Array.isArray(v)) {
            const proto = Object.getPrototypeOf(v);
            const isPojo = proto === Object.prototype || proto === null;
            if (!isPojo) {
              return {
                $constructor:
                  (v as object).constructor?.name ||
                  Object.prototype.toString.call(v),
              };
            }
          }
          seen.add(v as object);
        }
        return v;
      })
    );
  } catch {
    return { $unserializable: true };
  }
};

const renderer: NucleusRenderer = {
  version: NUCLEUSSTACK_DEVTOOLS_HOOK_VERSION,
  walkRoot: () => document.body,
  isNucleusElement: (el) => !!(el as any)?._n_?.ctr,
  inspect: (el) => {
    const internal = (el as any)?._n_;
    if (!internal?.ctr) return null;
    const propNames = Object.keys(internal.ctr.runtimeConfig?.props ?? {});
    const props: Record<string, unknown> = {};
    for (const name of propNames) {
      try {
        props[name] = toJsonSafe(el[name as keyof typeof el]);
      } catch {
        props[name] = "[unreadable]";
      }
    }
    return {
      tag: el.localName,
      id: el.id || null,
      isMounted: !!el["isMounted" as keyof typeof el],
      wasMounted: !!el["wasMounted" as keyof typeof el],
      isMoving: !!el["isMoving" as keyof typeof el],
      isAdopted: !!el["isAdopted" as keyof typeof el],
      propNames,
      props,
    };
  },
};

export const injectRendererIfNeeded = () => {
  if (didInject) return;
  const hook = getDevtoolsHook();
  if (!hook?.inject) return;
  didInject = true;
  hook.inject(renderer);
};

/**
 * Install (or replace) the global hook and (re)inject the renderer.
 * Used by tests and by late-attaching consumers (e.g. a bookmarklet).
 * Chrome extensions should set the global at `document_start` instead.
 *
 * Subscriber mirrors producer:
 *   attachDevtools({
 *     version: 1,
 *     publicize: (path, meta) => { … },
 *   })
 */
export const attachDevtools = (hook: DevtoolsHook) => {
  (globalThis as any)[NUCLEUSSTACK_DEVTOOLS_HOOK_KEY] = hook;
  didInject = false;
  injectRendererIfNeeded();
};

/**
 * Publish a DevTools event. No-op when no hook is installed.
 * Meta (except `weakElement`) is JSON-cloned in-page before crossing to the hook.
 *
 * @example
 * publicize(["nucleus", "constructed"], { weakElement, tag })
 * publicize(["quark", "rule", "run"], { weakHost, ruleId })
 */
export const publicize = (
  path: PublicizePath,
  meta: PublicizeMeta = {}
): void => {
  const hook = getDevtoolsHook();
  if (!hook?.publicize) return;
  const { weakElement, ...rest } = meta;
  hook.publicize(path, {
    ...(toJsonSafe(rest) as PublicizeMeta),
    ...(weakElement ? { weakElement } : {}),
  });
};
