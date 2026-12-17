/**
 * Runtime language tables, the prose-free half of `language.ts`. The
 * engine imports only this module (evaluator method allowlist and member
 * reads, selector classifier's pseudo-class support), so the docs in
 * `language.ts` stay out of production. `language.ts` builds its
 * documented rows on these tables; `language-docs.test.ts` keeps the two
 * in step.
 */

/**
 * Prototype methods an expression may call via the dot accessor
 * (`item.name.toLowerCase()`). Anything else throws; read without the
 * call, a method is `undefined` (`readMember`). Own functions of plain
 * objects / module namespaces (`isPlainObject`) are callable unlisted.
 * Documented in `language.ts` `ALLOWED_METHODS`.
 */
export const ALLOWED_METHOD_NAMES: readonly string[] = [
  // string
  "toLowerCase",
  "toUpperCase",
  "trim",
  "split",
  "charAt",
  "startsWith",
  "endsWith",
  "padStart",
  "padEnd",
  "replace",
  "replaceAll",
  "toString",
  // string + array
  "includes",
  "slice",
  "indexOf",
  "lastIndexOf",
  "concat",
  "at",
  // array
  "join",
  "flat",
  // number / date
  "toFixed",
  "toLocaleString",
  "toLocaleDateString",
  "toLocaleTimeString",
  "toISOString",
  // element
  "getAttribute",
  "hasAttribute",
  "matches",
  "closest",
];

export const METHOD_ALLOWLIST: ReadonlySet<string> = new Set(
  ALLOWED_METHOD_NAMES
);

/** Inherited members that are never fields, whatever their value. */
const BLOCKED_KEYS: ReadonlySet<unknown> = new Set([
  "__proto__",
  "caller",
  "arguments",
]);

const hasOwn = (target: unknown, key: PropertyKey): boolean =>
  Object.prototype.hasOwnProperty.call(target, key);

/**
 * Plain object or module namespace: the only holders whose own functions
 * an expression may read / call (`@use` exports, a provision's map).
 * Never a host object (window, document, element, event) or an instance.
 */
export const isPlainObject = (target: unknown): boolean => {
  if (typeof target !== "object" || target === null) return false;
  const proto = Object.getPrototypeOf(target);
  return proto === null || proto === Object.prototype;
};

/**
 * Member read (`.field`, `[key]`, `prop()`, dot paths): own data (keys,
 * indexes, `length`) and fields (getters: element / event properties,
 * `Map.size`, `Symbol.description`). A function is a value only as an own
 * property of a plain object; methods and `__proto__` read as `undefined`
 * (a prototype method is reached only by calling an allowed one).
 */
export const readMember = (target: unknown, key: unknown): unknown => {
  if (target == null) return undefined;
  const name = key as PropertyKey;
  // checked before reading: `caller` / `arguments` getters throw
  if (BLOCKED_KEYS.has(name) && !hasOwn(target, name)) return undefined;
  const value = (target as any)[name];
  if (typeof value !== "function") return value;
  return isPlainObject(target) && hasOwn(target, name) ? value : undefined;
};

export type PseudoClassKind =
  | "logical"
  | "relational"
  | "structural"
  | "attribute"
  | "static"
  | "unobserved";

export interface PseudoClassSupport {
  kind: PseudoClassKind;
  /** `attribute` kind: the attribute names the pseudo-class reflects. */
  attributes?: readonly string[];
}

const attribute = (...attributes: string[]): PseudoClassSupport => ({
  kind: "attribute",
  attributes,
});

/**
 * Pseudo-class name (no colon) → how Quark observes it.
 * `selector-utils.ts` classifies from this table; anything missing is
 * `unobserved` (first run only, warned at build). Every entry has a row
 * in `language.ts` `PSEUDO_CLASSES`.
 */
export const PSEUDO_CLASS_SUPPORT: Readonly<
  Record<string, PseudoClassSupport>
> = {
  // logical
  is: { kind: "logical" },
  where: { kind: "logical" },
  not: { kind: "logical" },
  // relational
  has: { kind: "relational" },
  // structural
  "first-child": { kind: "structural" },
  "last-child": { kind: "structural" },
  "only-child": { kind: "structural" },
  "nth-child": { kind: "structural" },
  "nth-last-child": { kind: "structural" },
  "first-of-type": { kind: "structural" },
  "last-of-type": { kind: "structural" },
  "only-of-type": { kind: "structural" },
  "nth-of-type": { kind: "structural" },
  "nth-last-of-type": { kind: "structural" },
  empty: { kind: "structural" },
  // attribute-backed
  disabled: attribute("disabled"),
  enabled: attribute("disabled"),
  required: attribute("required"),
  optional: attribute("required"),
  "read-only": attribute("readonly", "disabled", "contenteditable"),
  "read-write": attribute("readonly", "disabled", "contenteditable"),
  "any-link": attribute("href"),
  lang: attribute("lang"),
  open: attribute("open"),
  // static
  scope: { kind: "static" },
  root: { kind: "static" },
  // unobserved (interaction / browser state with no attribute behind it)
  hover: { kind: "unobserved" },
  focus: { kind: "unobserved" },
  "focus-within": { kind: "unobserved" },
  "focus-visible": { kind: "unobserved" },
  active: { kind: "unobserved" },
  visited: { kind: "unobserved" },
  link: { kind: "unobserved" },
  target: { kind: "unobserved" },
  checked: { kind: "unobserved" },
  indeterminate: { kind: "unobserved" },
  default: { kind: "unobserved" },
  valid: { kind: "unobserved" },
  invalid: { kind: "unobserved" },
  "in-range": { kind: "unobserved" },
  "out-of-range": { kind: "unobserved" },
  "placeholder-shown": { kind: "unobserved" },
  "popover-open": { kind: "unobserved" },
  modal: { kind: "unobserved" },
  fullscreen: { kind: "unobserved" },
  defined: { kind: "unobserved" },
  dir: { kind: "unobserved" },
};
