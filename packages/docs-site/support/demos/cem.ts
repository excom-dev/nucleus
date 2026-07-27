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
  }[];
  members?: {
    kind: string;
    name: string;
    readonly?: boolean;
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
 * Attributes are pre-partitioned into `options` (writeable inputs) and
 * `state` (read-only outputs) by looking each attribute's `fieldName` up
 * in the merged `members[]` array.
 */
export type ElementApi = {
  tag?: string;
  summary?: string;
  kind: "class" | "mixin";
  options: AttributeEntry[];
  state: AttributeEntry[];
  events: ApiEntry[];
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

export type AttributeEntry = ApiEntry<{ type?: string }>;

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
  mergeFromDeclaration(api, decl);
  for (const ref of decl.mixins ?? []) {
    if (!ref.package) continue;
    const mixin = firstDeclaration(resolveMixinCem(ref.package));
    if (!mixin) continue;
    // The mixin itself may declare further mixins — walk them too.
    mergeTransitive(api, mixin, ref.package, new Set([ref.package]), resolveMixinCem);
  }
  return api;
}

function blankApi(decl: CemDeclaration): ElementApi {
  return {
    tag: decl.tagName,
    summary: decl.summary,
    kind: decl.kind,
    options: [],
    state: [],
    events: [],
    slots: [],
    cssProperties: [],
    cssClasses: [],
    listens: [],
    defaultActions: [],
    expectedChildren: [],
  };
}

function mergeFromDeclaration(api: ElementApi, decl: CemDeclaration) {
  const readonlyByField = new Map<string, boolean>();
  for (const m of decl.members ?? []) {
    if (m.kind === "field") readonlyByField.set(m.name, !!m.readonly);
  }
  for (const a of decl.attributes ?? []) {
    const ro = a.fieldName ? readonlyByField.get(a.fieldName) : false;
    const entry: AttributeEntry = {
      name: a.name,
      type: a.type?.text,
      description: a.description ?? "",
      fieldName: a.fieldName,
    };
    (ro ? api.state : api.options).push(entry);
  }
  for (const e of decl.events ?? []) {
    api.events.push({ name: e.name, description: e.description ?? "" });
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
    api.listens.push({ name: l.name, description: l.description ?? "" });
  }
  for (const d of decl._nucleus?.defaultActions ?? []) {
    api.defaultActions.push({ name: d.name, description: d.description ?? "" });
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

function mergeTransitive(
  api: ElementApi,
  decl: CemDeclaration,
  fromPackage: string,
  seen: Set<string>,
  resolveMixinCem: ResolveMixinCem,
) {
  const before = snapshot(api);
  mergeFromDeclaration(api, decl);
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
  "options",
  "state",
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
