/**
 * Custom Elements Manifest (CEM) processing.
 *
 * Flattens a package's CEM declarations into a render-friendly `ElementApi`
 * shape. Composition (via `mixins[].package`) is resolved through the
 * caller-supplied `resolveMixinCem` lookup, which is what keeps this module
 * decoupled from how the host indexes packages.
 *
 * Entries contributed by a mixin carry `inheritedFrom` set to the contributing
 * package identifier (e.g. `@excom-dev/listenable-element`) so the rendered
 * table can label them.
 */

// --- Types --------------------------------------------------------------

export type AttributeSurface = "option" | "state" | "hybrid";

export type Cem = {
  schemaVersion?: string;
  modules?: {
    declarations?: CemDeclaration[];
  }[];
};

export type CemDeclaration = {
  kind: "class" | "mixin";
  name: string;
  tagName?: string;
  customElement?: boolean;
  summary?: string;
  description?: string;
  attributes?: {
    name: string;
    type?: { text?: string };
    description?: string;
    fieldName?: string;
    default?: string | number | boolean;
    /** Allowed values for enumerated attributes (CEM extension). */
    values?: string[];
  }[];
  members?: {
    kind: string;
    name: string;
    readonly?: boolean;
    _nucleus?: { surface?: AttributeSurface };
  }[];
  events?: { name: string; description?: string }[];
  slots?: { name: string; description?: string }[];
  cssProperties?: {
    name: string;
    description?: string;
    syntax?: string;
    default?: string;
  }[];
  mixins?: { name: string; package?: string }[];
  _nucleus?: {
    listens?: { name: string; description?: string }[];
    defaultActions?: { name: string; description?: string }[];
    expectedChildren?: {
      relationship: "child" | "descendant";
      selector: string;
      required: boolean;
      description?: string;
    }[];
    cssClasses?: { name: string; description?: string }[];
  };
};

/**
 * Flattened, render-friendly view of a CEM declaration.
 *
 * Attributes are a single collection; each entry's `surface` is
 * `"option" | "state" | "hybrid"` (from the member's `_nucleus.surface`,
 * falling back to `readonly` for older CEMs).
 */
export type ElementApi = {
  tag?: string;
  summary?: string;
  kind: "class" | "mixin";
  attributes: AttributeEntry[];
  events: ApiEntry<{ defaultAction?: string }>[];
  slots: ApiEntry[];
  cssProperties: ApiEntry<{ syntax?: string; default?: string }>[];
  cssClasses: ApiEntry[];
  listens: ApiEntry[];
  defaultActions: ApiEntry[];
  expectedChildren: ApiEntry<{
    relationship: "child" | "descendant";
    selector: string;
    required: boolean;
  }>[];
};

export type AttributeEntry = ApiEntry<{
  type?: string;
  default?: string;
  /** Pipe-joined enum literals for display, e.g. `"" | "eager" | "lazy"`. */
  values?: string;
  surface: AttributeSurface;
}>;

export type ApiEntry<Extra = unknown> = {
  name: string;
  description: string;
  fieldName?: string;
  inheritedFrom?: string;
} & Extra;

/**
 * Resolves a `mixins[].package` reference (e.g.
 * `@excom-dev/listenable-element`) to its CEM. Implementations may return
 * `undefined` to short-circuit composition for refs that should not
 * contribute to the flattened API (non-base packages, missing CEMs, etc.).
 */
export type ResolveMixinCem = (packageRef: string) => Cem | undefined;

// --- Public API ---------------------------------------------------------

export function firstDeclaration(
  cem: Cem | undefined,
): CemDeclaration | undefined {
  return cem?.modules?.[0]?.declarations?.[0];
}

export function allDeclarations(cem: Cem | undefined): CemDeclaration[] {
  const out: CemDeclaration[] = [];
  for (const mod of cem?.modules ?? []) {
    for (const d of mod.declarations ?? []) out.push(d);
  }
  return out;
}

export function flattenCem(
  cem: Cem | undefined,
  resolveMixinCem: ResolveMixinCem,
): ElementApi[] {
  return allDeclarations(cem).map((decl) => toFlatApi(decl, resolveMixinCem));
}

// --- Flattening ---------------------------------------------------------

function toFlatApi(
  decl: CemDeclaration,
  resolveMixinCem: ResolveMixinCem,
): ElementApi {
  const api = blankApi(decl);
  mergeFromDeclaration(api, decl, api.tag);
  for (const ref of decl.mixins ?? []) {
    if (!ref.package) continue;
    const mixin = firstDeclaration(resolveMixinCem(ref.package));
    if (!mixin) continue;
    // The mixin itself may declare further mixins — walk them too.
    mergeTransitive(api, mixin, ref.package, new Set([ref.package]), resolveMixinCem);
  }
  attachDefaultActions(api);
  sortApiCollections(api);
  return api;
}

function blankApi(decl: CemDeclaration): ElementApi {
  return {
    tag: decl.tagName,
    summary: decl.summary,
    kind: decl.kind,
    attributes: [],
    events: [],
    slots: [],
    cssProperties: [],
    cssClasses: [],
    listens: [],
    defaultActions: [],
    expectedChildren: [],
  };
}

function mergeFromDeclaration(
  api: ElementApi,
  decl: CemDeclaration,
  tagForPlaceholder?: string,
) {
  const tag = resolveTagForPlaceholder(tagForPlaceholder ?? api.tag, decl);
  const surfaceByField = new Map<string, AttributeSurface>();
  for (const m of decl.members ?? []) {
    if (m.kind !== "field") continue;
    surfaceByField.set(
      m.name,
      m._nucleus?.surface ?? (m.readonly ? "state" : "option"),
    );
  }
  for (const a of decl.attributes ?? []) {
    const surface: AttributeSurface = a.fieldName
      ? (surfaceByField.get(a.fieldName) ?? "option")
      : "option";
    const entry: AttributeEntry = {
      name: a.name,
      type: a.type?.text,
      description: a.description ?? "",
      fieldName: a.fieldName,
      surface,
    };
    if (a.default !== undefined) {
      entry.default = JSON.stringify(coerceDefault(a.default, a.type?.text));
    }
    if (a.values?.length) {
      entry.values = a.values.map(formatValueToken).join(" | ");
    }
    api.attributes.push(entry);
  }
  for (const e of decl.events ?? []) {
    api.events.push({
      name: applyTagPlaceholder(e.name, tag),
      description: applyTagPlaceholder(e.description ?? "", tag),
    });
  }
  for (const s of decl.slots ?? []) {
    api.slots.push({ name: s.name, description: s.description ?? "" });
  }
  for (const c of decl.cssProperties ?? []) {
    api.cssProperties.push({
      name: c.name,
      description: c.description ?? "",
      syntax: c.syntax,
      default: c.default,
    });
  }
  for (const c of decl._nucleus?.cssClasses ?? []) {
    api.cssClasses.push({ name: c.name, description: c.description ?? "" });
  }
  for (const l of decl._nucleus?.listens ?? []) {
    api.listens.push({
      name: applyTagPlaceholder(l.name, tag),
      description: applyTagPlaceholder(l.description ?? "", tag),
    });
  }
  for (const d of decl._nucleus?.defaultActions ?? []) {
    api.defaultActions.push({
      name: applyTagPlaceholder(d.name, tag),
      description: applyTagPlaceholder(d.description ?? "", tag),
    });
  }
  for (const ld of decl._nucleus?.expectedChildren ?? []) {
    api.expectedChildren.push({
      name: `${ld.relationship}:${ld.selector}`,
      relationship: ld.relationship,
      selector: ld.selector,
      required: ld.required,
      description: ld.description ?? "",
    });
  }
}

/** Prefer a real consumer tag over mixin placeholders like `noop-tag`. */
function resolveTagForPlaceholder(
  preferred: string | undefined,
  decl: CemDeclaration,
): string | undefined {
  if (preferred && preferred !== "noop-tag") return preferred;
  if (decl.tagName && decl.tagName !== "noop-tag") return decl.tagName;
  return preferred;
}

function applyTagPlaceholder(text: string, tag?: string): string {
  if (!tag || tag === "noop-tag") return text;
  return text.replaceAll("{tag}", tag);
}

/**
 * Enum literals (`""`, `"eager"`, …) are shown quoted via JSON.stringify.
 * Freeform `@values` tokens (`<CSS Selector>`, …) are shown as authored.
 */
function formatValueToken(v: string | number | boolean): string {
  if (
    typeof v === "number" ||
    typeof v === "boolean" ||
    v === "" ||
    /^(true|false|-?\d+(?:\.\d+)?)$/.test(v) ||
    /^[\w.-]+$/.test(v)
  ) {
    return JSON.stringify(v);
  }
  return String(v);
}

/**
 * Older CEMs stored number/boolean defaults as strings (`"0"`). Coerce so
 * `JSON.stringify` prints `0` / `true` instead of `"0"` / `"true"`.
 */
function coerceDefault(value: unknown, type?: string): unknown {
  if (typeof value !== "string") return value;
  if (type === "number" && /^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  if (type === "boolean") {
    if (value === "true") return true;
    if (value === "false") return false;
  }
  return value;
}

/** Fold matching default-action copy onto each dispatched event for the UI. */
function attachDefaultActions(api: ElementApi) {
  if (!api.defaultActions.length) return;
  const byName = new Map(api.defaultActions.map((d) => [d.name, d.description]));
  for (const e of api.events) {
    const action = byName.get(e.name);
    if (action) e.defaultAction = action;
  }
}

const SURFACE_ORDER: Record<AttributeSurface, number> = {
  option: 0,
  hybrid: 1,
  state: 2,
};

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name);
}

function sortApiCollections(api: ElementApi) {
  api.attributes.sort(
    (a, b) =>
      SURFACE_ORDER[a.surface] - SURFACE_ORDER[b.surface] || byName(a, b),
  );
  api.events.sort(byName);
  api.slots.sort(byName);
  api.cssProperties.sort(byName);
  api.cssClasses.sort(byName);
  api.listens.sort(byName);
  api.defaultActions.sort(byName);
  api.expectedChildren.sort(byName);
}

function mergeTransitive(
  api: ElementApi,
  decl: CemDeclaration,
  fromPackage: string,
  seen: Set<string>,
  resolveMixinCem: ResolveMixinCem,
) {
  const before = snapshot(api);
  mergeFromDeclaration(api, decl, api.tag);
  tagInherited(api, before, fromPackage);

  for (const ref of decl.mixins ?? []) {
    if (!ref.package || seen.has(ref.package)) continue;
    const next = new Set(seen).add(ref.package);
    const nested = firstDeclaration(resolveMixinCem(ref.package));
    if (!nested) continue;
    mergeTransitive(api, nested, ref.package, next, resolveMixinCem);
  }
}

const COUNTED_KEYS = [
  "attributes",
  "events",
  "slots",
  "cssProperties",
  "cssClasses",
  "listens",
  "defaultActions",
  "expectedChildren",
] as const;

function snapshot(api: ElementApi): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of COUNTED_KEYS) out[key] = api[key].length;
  return out;
}

function tagInherited(
  api: ElementApi,
  before: Record<string, number>,
  fromPackage: string,
) {
  for (const key of COUNTED_KEYS) {
    const arr = api[key] as ApiEntry[];
    for (let i = before[key]; i < arr.length; i++) {
      if (!arr[i].inheritedFrom) arr[i].inheritedFrom = fromPackage;
    }
  }
}
