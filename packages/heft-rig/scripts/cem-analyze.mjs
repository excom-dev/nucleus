/**
 * Turns a Nucleus element source file into a Custom Elements Manifest
 * (https://github.com/webcomponents/custom-elements-manifest) declaration.
 *
 * Shape of the output:
 *
 *   - For packages that register a custom element (either via a bare
 *     `Nucleus({ tag: "..." })` with a real tag, or via
 *     `Nucleus.compose([Base, Nucleus({ tag: "..." })])`), emit a
 *     `{ kind: "class", customElement: true, tagName, ... }` declaration.
 *   - For packages that define a Nucleus element intended only as a
 *     composition base (detected by the `tag: "noop-tag"` convention),
 *     emit a `{ kind: "mixin" }` declaration. These never register and
 *     should not be documented as elements in their own right.
 *
 * Inheritance is recorded symbolically via `mixins` — the emit step
 * doesn't resolve any other package's CEM. Flattening the surface of a
 * composed element is a render-time concern.
 *
 * Nucleus-specific tags that CEM has no vocabulary for (`@listens`,
 * `@default-action`, `@child`, `@descendant`, and CSS `@cssclass` from
 * stylesheets) are stashed in a namespaced `_nucleus` object on the
 * declaration so CEM validators ignore them but downstream renderers can
 * pick them up. CSS custom properties from `src/*.css` (`@cssproperty`)
 * merge into the spec `cssProperties` field via `build-cem.mjs`.
 *
 * This analyzer is a pragmatic regex shim. Swapping in
 * `@custom-elements-manifest/analyzer` with a Nucleus plugin later would
 * change only this file; the emitted CEM shape is already
 * spec-compatible.
 */

/**
 * @param {string} src - TypeScript source of the package's main module.
 * @param {object} opts
 * @param {string} opts.modulePath - Path to the module, relative to the
 *   package root. Embedded in the `path` and `module` fields of the CEM.
 * @param {(identifier: string) => { package: string } | undefined} opts.resolveImport
 *   - Looks up where an identifier used in `Nucleus.compose([...])` was
 *     imported from. Return `{ package: "@excom-dev/foo" }` or
 *     `undefined` if we can't tell.
 * @returns {object | undefined} The CEM document, or undefined if the
 *   source doesn't define a Nucleus element.
 */
export function analyzeSource(src, { modulePath, resolveImport }) {
  const def = findElementDefinition(src);
  if (!def) return undefined;

  const tag = def.tag;
  const isMixin = tag === "noop-tag";

  const declaration = {
    kind: isMixin ? "mixin" : "class",
    name: def.exportName ?? defaultExportName(modulePath),
  };

  if (!isMixin) {
    declaration.customElement = true;
    declaration.tagName = tag;
  }

  const mixins = def.composedBases
    .map((identifier) => {
      const ref = resolveImport?.(identifier);
      if (!ref) return null;
      return { name: identifier, package: ref.package };
    })
    .filter(Boolean);
  if (mixins.length) declaration.mixins = mixins;

  const jsdocTags = collectJsDocTags(src);

  if (jsdocTags.summary) declaration.summary = jsdocTags.summary;
  if (jsdocTags.description) declaration.description = jsdocTags.description;

  const { attributes, members } = extractInlineSurface(def.propsBody);
  if (attributes.length) declaration.attributes = attributes;
  if (members.length) declaration.members = members;

  if (jsdocTags.events.length) declaration.events = jsdocTags.events;
  if (jsdocTags.slots.length) declaration.slots = jsdocTags.slots;
  if (jsdocTags.cssProperties.length) {
    declaration.cssProperties = jsdocTags.cssProperties;
  }

  const nucleusExt = {};
  if (jsdocTags.listens.length) nucleusExt.listens = jsdocTags.listens;
  if (jsdocTags.defaultActions.length) {
    nucleusExt.defaultActions = jsdocTags.defaultActions;
  }
  if (jsdocTags.expectedChildren.length) nucleusExt.expectedChildren = jsdocTags.expectedChildren;
  if (Object.keys(nucleusExt).length) declaration._nucleus = nucleusExt;

  const moduleEntry = {
    kind: "javascript-module",
    path: modulePath,
    declarations: [declaration],
    exports: [
      {
        kind: "js",
        name: declaration.name,
        declaration: { name: declaration.name, module: modulePath },
      },
    ],
  };
  if (!isMixin) {
    moduleEntry.exports.push({
      kind: "custom-element-definition",
      name: tag,
      declaration: { name: declaration.name, module: modulePath },
    });
  }

  return {
    schemaVersion: "1.0.0",
    modules: [moduleEntry],
  };
}

// --- Nucleus element detection ------------------------------------------
//
// Handles three shapes:
//   1. `export const Foo = Nucleus({ tag, props })`
//   2. `export const Foo = Nucleus.compose([Base, Nucleus({ tag, props })])`
//   3. `export const Foo = Nucleus.compose([A, B, Nucleus({ tag, props })])`
//      .defineMethods(...).onEvent(...) etc — chaining is ignored for
//      detection; only the top-level assigned expression matters.

function findElementDefinition(src) {
  const innerCall = findInnerNucleusCall(src);
  if (!innerCall) return undefined;

  const tag = extractTagFromPropsObject(innerCall.objectSource);
  if (!tag) return undefined;

  const propsBody = findPropsBody(innerCall.objectSource);

  const exportName = findExportNameBefore(src, innerCall.exportStatementStart);

  const composedBases = findComposedBases(src, innerCall);

  return {
    tag,
    propsBody: propsBody ?? "",
    exportName,
    composedBases,
  };
}

// Locate the `Nucleus({ tag: ..., props: ... })` call (the "inner" one in
// a composition). Returns the span of the object literal inside, plus the
// start of the enclosing `export const Foo = ...` statement if present.
function findInnerNucleusCall(src) {
  const re = /Nucleus\s*\(\s*(\{)/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const openIdx = m.index + m[0].length - 1;
    const closeIdx = findMatchingBrace(src, openIdx);
    if (closeIdx < 0) continue;
    const objectSource = src.slice(openIdx, closeIdx + 1);
    if (!/\btag\s*:/.test(objectSource)) continue;

    const exportStatementStart = findExportStatementStart(src, m.index);
    return { objectSource, exportStatementStart, nucleusCallStart: m.index };
  }
  return undefined;
}

function findExportStatementStart(src, nucleusIdx) {
  const head = src.slice(0, nucleusIdx);
  const m = /export\s+const\s+\w+\s*=\s*(?:[\s\S]*?)$/.exec(head);
  return m ? m.index : nucleusIdx;
}

function findExportNameBefore(src, statementStart) {
  const slice = src.slice(statementStart);
  const m = /export\s+const\s+(\w+)\s*=/.exec(slice);
  return m?.[1];
}

function extractTagFromPropsObject(objectSource) {
  const m = /\btag\s*:\s*(["'`])([^"'`]+)\1/.exec(objectSource);
  return m?.[2];
}

// Given the outer `Nucleus.compose([...])` that contains the inner
// `Nucleus({...})`, return the list of identifiers before the inner call.
function findComposedBases(src, innerCall) {
  const head = src.slice(0, innerCall.nucleusCallStart);
  const m = /Nucleus\s*\.\s*compose\s*\(\s*\[\s*$/.exec(head.replace(/\s+$/, "") + " ")
    // fallback: search for `.compose([` preceding the inner call
    ?? null;

  // Walk backwards looking for `Nucleus.compose([` within a reasonable
  // distance. `.exec` above won't anchor across newlines reliably, so do
  // it by searching explicitly.
  const composeIdx = head.lastIndexOf(".compose");
  if (composeIdx < 0) return [];
  const openBracketIdx = head.indexOf("[", composeIdx);
  if (openBracketIdx < 0) return [];

  const between = src.slice(openBracketIdx + 1, innerCall.nucleusCallStart);

  // Bases are comma-separated identifiers. Strip comments and whitespace,
  // then split. The last item (the inner Nucleus call) is not included in
  // `between` by construction.
  const cleaned = stripCommentsAndStrings(between)
    .replace(/,\s*$/, "")
    .trim();
  if (!cleaned) return [];

  return cleaned
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\w[\w$]*$/.test(s));
}

function stripCommentsAndStrings(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/`(?:\\.|[^`\\])*`/g, "``");
}

// --- Props / inline attribute extraction --------------------------------

function findPropsBody(objectSource) {
  const propsIdx = objectSource.search(/\bprops\s*:\s*\{/);
  if (propsIdx < 0) return null;
  const openIdx = objectSource.indexOf("{", propsIdx);
  const closeIdx = findMatchingBrace(objectSource, openIdx);
  if (closeIdx < 0) return null;
  return objectSource.slice(openIdx + 1, closeIdx);
}

function primitiveTypeFor(name) {
  switch (name) {
    case "Boolean":
      return "boolean";
    case "String":
      return "string";
    case "Number":
      return "number";
    case "DOMTokenList":
      return "tokenlist";
    default:
      return null;
  }
}

// Builds CEM `attributes[]` and a parallel `members[]` of class fields
// from inline JSDoc on each prop. `@option` / `@state` (or both → hybrid)
// set `_nucleus.surface`; only pure state fields are `readonly`.
// The same JSDoc description is used for both so a CEM consumer that only
// reads `members[]` doesn't lose context.
function extractInlineSurface(propsBody) {
  if (!propsBody) return { attributes: [], members: [] };
  const attributes = [];
  const members = [];
  for (const entry of parsePropsEntries(propsBody)) {
    const built = entryToSurface(entry);
    if (!built) continue;
    attributes.push(built.attribute);
    members.push(built.field);
  }
  return { attributes, members };
}

function parsePropsEntries(body) {
  const entries = [];
  let i = 0;
  let pendingComment = null;

  while (i < body.length) {
    const c = body[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === "/" && body[i + 1] === "*" && body[i + 2] === "*") {
      const end = body.indexOf("*/", i);
      if (end < 0) break;
      pendingComment = body.slice(i + 3, end);
      i = end + 2;
      continue;
    }
    if (c === "/" && body[i + 1] === "*") {
      const end = body.indexOf("*/", i);
      i = end < 0 ? body.length : end + 2;
      continue;
    }
    if (c === "/" && body[i + 1] === "/") {
      const end = body.indexOf("\n", i);
      i = end < 0 ? body.length : end + 1;
      continue;
    }
    const nameMatch = /^(\w+)/.exec(body.slice(i));
    if (nameMatch) {
      const name = nameMatch[1];
      i += name.length;
      while (i < body.length && /\s/.test(body[i])) i++;
      if (body[i] !== ":") {
        pendingComment = null;
        continue;
      }
      i++;
      const valueStart = i;
      let depth = 0;
      while (i < body.length) {
        const ch = body[i];
        // Treat `=>` as an atomic token so the `>` isn't accounted as a
        // closing bracket (which would drive `depth` negative and make
        // the parser swallow subsequent props).
        if (ch === "=" && body[i + 1] === ">") {
          i += 2;
          continue;
        }
        // Strings have to be skipped regardless of depth; otherwise an
        // angle bracket inside a string (e.g. `":scope > template"` used
        // as a default value) flips the depth counter and silently
        // truncates this prop's value, dropping every prop after it.
        if (ch === '"' || ch === "'" || ch === "`") {
          let j = i + 1;
          while (j < body.length && body[j] !== ch) {
            if (body[j] === "\\") j++;
            j++;
          }
          i = j + 1;
          continue;
        }
        if (ch === "{" || ch === "[" || ch === "(" || ch === "<") depth++;
        else if (ch === "}" || ch === "]" || ch === ")" || ch === ">") depth--;
        else if (ch === "," && depth === 0) break;
        i++;
      }
      entries.push({
        name,
        value: body.slice(valueStart, i).trim(),
        comment: pendingComment,
      });
      pendingComment = null;
      if (body[i] === ",") i++;
      continue;
    }
    i++;
  }
  return entries;
}

function entryToSurface(entry) {
  if (!entry.comment) return null;
  if (entry.name.startsWith("_")) return null;

  const value = entry.value;
  let typeName = null;
  if (/^\{/.test(value)) {
    if (/\battr\s*:\s*false\b/.test(value)) return null;
    const typeMatch = /\btype\s*:\s*(\w+)/.exec(value);
    if (typeMatch) typeName = typeMatch[1];
  } else {
    const m = /^(\w+)/.exec(value);
    if (m) typeName = m[1];
  }
  if (!typeName) return null;

  const mappedType = primitiveTypeFor(typeName);
  if (!mappedType) return null;

  // `@option` / `@state` (or both → hybrid) describe how the prop surfaces
  // to consumers. Tags are stripped from the rendered description.
  //   option  — writeable configuration
  //   state   — read-only, element-managed output
  //   hybrid  — writeable AND useful as live state (CSS / Quark)
  const hasOption = /(^|\n)\s*\*?\s*@option\b/.test(entry.comment);
  const hasState = /(^|\n)\s*\*?\s*@state\b/.test(entry.comment);
  const surface =
    hasOption && hasState ? "hybrid" : hasState ? "state" : "option";
  const description = cleanJsDocBody(stripKindTags(entry.comment));
  // Manual `@values` / `@default` win over values inferred from
  // `isValid: […].includes(…)` / `defaultValue: () => …`.
  const values =
    extractJsDocValues(entry.comment) ?? extractEnumValues(value);
  const defaultValue =
    extractJsDocDefault(entry.comment) ?? extractDefaultValue(value);
  // Type stays the primitive (`string`, `boolean`, …). Enumerations and
  // freeform tokens belong in `values`, not `type.text`.
  const type = { text: mappedType };

  const attribute = {
    name: camelToKebab(entry.name),
    type,
    description,
    fieldName: entry.name,
  };
  if (defaultValue !== undefined) attribute.default = defaultValue;
  // Allowed values for enumerated / constrained attributes. Not a
  // first-class CEM field yet (see CEM issue #51); emitted so docs /
  // tooling can render an explicit Values column.
  if (values?.length) attribute.values = values;

  return {
    attribute,
    field: {
      kind: "field",
      name: entry.name,
      type,
      privacy: "public",
      // Only pure state is readonly in CEM; hybrid stays assignable.
      readonly: surface === "state",
      description,
      ...(defaultValue !== undefined ? { default: defaultValue } : {}),
      _nucleus: { surface },
    },
  };
}

/**
 * Pulls the string/number/boolean returned by `defaultValue: () => …`.
 * Only handles simple literal arrow bodies (the Nucleus convention).
 */
function extractDefaultValue(propValue) {
  const m =
    /\bdefaultValue\s*:\s*\(\s*\)\s*=>\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|-?\d+(?:\.\d+)?|true|false)/.exec(
      propValue,
    );
  if (!m) return undefined;
  return parseLiteral(m[1]);
}

/**
 * Pulls the array passed to `.includes(...)` inside an `isValid` arrow —
 * Nucleus's conventional enum check:
 *   isValid: (v) => ["", "eager", "idle", "lazy"].includes(v)
 */
function extractEnumValues(propValue) {
  const isValidIdx = propValue.search(/\bisValid\s*:/);
  if (isValidIdx < 0) return undefined;
  const slice = propValue.slice(isValidIdx);
  const m =
    /\[\s*((?:(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|-?\d+(?:\.\d+)?|true|false)\s*,\s*)*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|-?\d+(?:\.\d+)?|true|false))\s*\]\s*\.includes/.exec(
      slice,
    );
  if (!m) return undefined;
  return m[1].split(",").map((part) => parseLiteral(part.trim()));
}

/**
 * Parses a JS literal token into a JSON-typed value so CEM `default` /
 * `values` keep number/boolean identity (docs can `JSON.stringify` without
 * spuriously quoting `0` as `"0"`).
 */
function parseLiteral(raw) {
  const q = raw[0];
  if (q === '"' || q === "'" || q === "`") {
    return raw
      .slice(1, -1)
      .replace(/\\([\\'"`nrt])/g, (_, ch) =>
        ch === "n" ? "\n" : ch === "r" ? "\r" : ch === "t" ? "\t" : ch,
      );
  }
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

/**
 * `@values <token> | <token> | …` — freeform or literal tokens for the
 * Values column. Pipe-separated; surrounding quotes on a token are stripped.
 */
function extractJsDocValues(comment) {
  const rest = extractJsDocTagRest(comment, "values");
  if (rest === undefined) return undefined;
  const parts = rest
    .split("|")
    .map((p) => {
      const t = p.trim();
      if (!t) return undefined;
      const q = t[0];
      if (
        (q === '"' || q === "'" || q === "`") &&
        t.length >= 2 &&
        t[t.length - 1] === q
      ) {
        return parseLiteral(t);
      }
      return t;
    })
    .filter((p) => p !== undefined);
  return parts.length ? parts : undefined;
}

/** `@default <value>` — rest of the line (quotes stripped when present). */
function extractJsDocDefault(comment) {
  // `(?!-)` so `@default-action` is not treated as `@default`.
  const rest = extractJsDocTagRest(comment, "default(?!-)");
  if (rest === undefined || rest === "") return undefined;
  return parseLiteral(rest);
}

function extractJsDocTagRest(comment, tagPattern) {
  const re = new RegExp(
    `(?:^|\\n)\\s*\\*?\\s*@${tagPattern}\\b[ \\t]*([^\\n]*)`,
  );
  const m = re.exec(comment);
  if (!m) return undefined;
  return m[1].trim();
}

function stripKindTags(comment) {
  // `(?!-)` keeps `@default-action` out of the `@default` strip.
  return comment.replace(
    /^[ \t]*\*?[ \t]*@(?:option|state|values|default(?!-))\b[^\n]*\n?/gm,
    "",
  );
}

// --- JSDoc tag collection -----------------------------------------------
//
// All `/** ... */` blocks in the file are scanned; any recognized @-tag
// found contributes to the declaration. `@summary` is taken from the first
// block that has one. Unknown tags are ignored.

function collectJsDocTags(src) {
  const result = {
    summary: undefined,
    description: undefined,
    events: [],
    listens: [],
    defaultActions: [],
    slots: [],
    cssProperties: [],
    expectedChildren: [],
  };

  for (const body of findAllJsDocBodies(src)) {
    if (!result.summary) {
      const s = /@summary\s+([^\n]+)/.exec(body);
      if (s) result.summary = s[1].trim();
    }
    if (!result.description) {
      const maybe = extractLeadingDescription(body);
      if (maybe) result.description = maybe;
    }
    for (const block of splitByAt(body)) {
      consumeTagBlock(block, result);
    }
  }
  return result;
}

function extractLeadingDescription(body) {
  const beforeFirstTag = body.split(/\n(?=@\w+)/)[0];
  const trimmed = beforeFirstTag
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  // Only accept as "description" if it's a real sentence (>= 10 chars and
  // contains a letter). Avoid picking up single-word inline prop docs.
  if (trimmed.length >= 20 && /[A-Za-z]/.test(trimmed) && !/^@/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function consumeTagBlock(block, api) {
  const m = /^@(default-action|fires|listens|slot|cssprop|child|descendant)\b(.*)$/s.exec(
    block,
  );
  if (!m) return;
  const [, kind, rest] = m;
  const collapsed = rest.replace(/\s+/g, " ").trim();
  if (kind === "fires" || kind === "listens" || kind === "default-action") {
    const em = /^([^\s]+)\s*-?\s*(.*)$/.exec(collapsed);
    if (em) {
      const bucket =
        kind === "fires"
          ? api.events
          : kind === "listens"
            ? api.listens
            : api.defaultActions;
      bucket.push({ name: em[1], description: em[2] || "" });
    }
  } else if (kind === "slot") {
    const sm = /^([^\s]+)\s*-?\s*(.*)$/.exec(collapsed);
    if (sm) api.slots.push({ name: sm[1], description: sm[2] || "" });
  } else if (kind === "cssprop") {
    const cm = /^([^\s]+)\s*-?\s*(.*)$/.exec(collapsed);
    if (cm) api.cssProperties.push({ name: cm[1], description: cm[2] || "" });
  } else if (kind === "child" || kind === "descendant") {
    // @child <selector> - desc     (required immediate child)
    // @child ?<selector> - desc    (optional immediate child)
    // @descendant <selector> - desc / @descendant ?<selector> - desc
    // A leading `?` on the selector token marks optionality; no valid CSS
    // selector starts with `?`, so the marker is unambiguous.
    const ldm = /^(\?)?(\S+)\s*-?\s*(.*)$/.exec(collapsed);
    if (ldm) {
      api.expectedChildren.push({
        relationship: kind,
        selector: ldm[2],
        required: !ldm[1],
        description: ldm[3] || "",
      });
    }
  }
}

function findAllJsDocBodies(src) {
  const bodies = [];
  const re = /\/\*\*([\s\S]*?)\*\//g;
  let m;
  while ((m = re.exec(src)) !== null) {
    bodies.push(
      m[1]
        .split("\n")
        .map((l) => l.replace(/^\s*\*\s?/, ""))
        .join("\n"),
    );
  }
  return bodies;
}

function splitByAt(body) {
  const blocks = [];
  let current = "";
  for (const line of body.split("\n")) {
    if (/^@\w+/.test(line)) {
      if (current) blocks.push(current.trim());
      current = line;
    } else if (current) {
      current += "\n" + line;
    }
  }
  if (current) blocks.push(current.trim());
  return blocks;
}

// --- Shared utilities ---------------------------------------------------

export function findMatchingBrace(src, openIdx) {
  let depth = 0;
  let i = openIdx;
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl + 1;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        j++;
      }
      i = j + 1;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function camelToKebab(s) {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

function cleanJsDocBody(raw) {
  return raw
    .split("\n")
    .map((l) => l.replace(/^\s*\*\s?/, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function defaultExportName(modulePath) {
  const base = modulePath
    .replace(/\.[cm]?[jt]sx?$/, "")
    .split("/")
    .pop();
  return base
    .split(/[^A-Za-z0-9]/)
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join("");
}

// --- Import resolution helpers (used by the CLI) ------------------------

/**
 * Builds a `resolveImport(identifier)` function from the source's
 * top-level `import` statements. Only `@excom-dev/*` imports are
 * recognized; identifiers from other packages are treated as opaque.
 */
export function makeImportResolver(src) {
  const importMap = new Map();
  const importRe = /import\s+(?:type\s+)?(?:\{([^}]+)\}|(\w+))\s+from\s+(["'])(@excom-dev\/[^"']+)\3/g;
  let m;
  while ((m = importRe.exec(src)) !== null) {
    const [, named, def, , pkg] = m;
    if (named) {
      for (const raw of named.split(",")) {
        const id = raw.trim().split(/\s+as\s+/).pop();
        if (id) importMap.set(id, { package: pkg });
      }
    } else if (def) {
      importMap.set(def, { package: pkg });
    }
  }
  return (identifier) => importMap.get(identifier);
}
