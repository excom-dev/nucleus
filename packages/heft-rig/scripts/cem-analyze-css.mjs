/**
 * Parse a package stylesheet for Custom Elements Manifest documentation.
 *
 * Document CSS custom properties and host classes with JSDoc-style blocks
 * immediately above the declaration / selector:
 *
 *   /**
 *    * Accent color for the control chrome.
 *    * @cssproperty
 *    * @syntax <color>
 *    * @default var(--v-primary, blue)
 *    *\/
 *   --super-input-primary: var(--v-primary, blue);
 *
 *   /**
 *    * Floating-label / raised-border appearance.
 *    * @cssclass
 *    *\/
 *   &.raised { … }
 *
 * Recognized tags:
 *   @cssproperty / @cssprop  — public CSS custom property (CEM `cssProperties`)
 *   @cssclass                — host/utility class (emitted under `_nucleus.cssClasses`;
 *                              CEM has no first-class field for CSS classes)
 *   @syntax                  — CSS Properties and Values API syntax string
 *   @default                 — default value (falls back to the declaration value)
 *   @summary                 — short listing summary
 *   @internal / @ignore      — omit from the manifest
 *   @element <tag>           — bind this stylesheet to a tag (file-level or once)
 *
 * Property / class names may be given on the tag (`@cssproperty --foo`) or
 * inferred from the following `--foo:` / `.foo` / `&.foo` construct.
 */

/**
 * @param {string} src
 * @returns {{
 *   element?: string,
 *   cssProperties: Array<{
 *     name: string,
 *     description?: string,
 *     summary?: string,
 *     syntax?: string,
 *     default?: string,
 *   }>,
 *   cssClasses: Array<{
 *     name: string,
 *     description?: string,
 *     summary?: string,
 *   }>,
 * }}
 */
export function analyzeCss(src) {
  const cssProperties = [];
  const cssClasses = [];
  let element;

  const re = /\/\*\*([\s\S]*?)\*\//g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const body = stripStars(m[1]);
    const tags = parseTags(body);
    const description = leadingDescription(body);

    if (tags.element && !element) element = tags.element;

    if (tags.internal) continue;

    const after = src.slice(m.index + m[0].length);
    const nextDecl = peekNextConstruct(after);

    if (tags.cssproperty) {
      const name =
        tags.csspropertyName ||
        (nextDecl?.kind === "custom-property" ? nextDecl.name : null);
      if (!name) continue;
      const entry = {
        name: name.startsWith("--") ? name : `--${name}`,
      };
      if (description) entry.description = description;
      if (tags.summary) entry.summary = tags.summary;
      if (tags.syntax) entry.syntax = tags.syntax;
      const defaultValue =
        tags.defaultValue ??
        (nextDecl?.kind === "custom-property" ? nextDecl.value : undefined);
      if (defaultValue) entry.default = defaultValue;
      cssProperties.push(entry);
    }

    if (tags.cssclass) {
      const name =
        tags.cssclassName ||
        (nextDecl?.kind === "class" ? nextDecl.name : null);
      if (!name) continue;
      const entry = { name: name.replace(/^\./, "") };
      if (description) entry.description = description;
      if (tags.summary) entry.summary = tags.summary;
      cssClasses.push(entry);
    }
  }

  return {
    ...(element ? { element } : {}),
    cssProperties,
    cssClasses,
  };
}

function stripStars(raw) {
  return raw
    .split("\n")
    .map((l) => l.replace(/^\s*\*\s?/, ""))
    .join("\n");
}

function leadingDescription(body) {
  const beforeFirstTag = body.split(/\n(?=@\w+)/)[0];
  const trimmed = beforeFirstTag
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!trimmed || /^@/.test(trimmed)) return undefined;
  return trimmed;
}

function parseTags(body) {
  const out = {
    cssproperty: false,
    csspropertyName: undefined,
    cssclass: false,
    cssclassName: undefined,
    syntax: undefined,
    defaultValue: undefined,
    summary: undefined,
    element: undefined,
    internal: false,
  };

  for (const block of splitByAt(body)) {
    const m =
      /^@(cssproperty|cssprop|cssclass|syntax|default|summary|element|internal|ignore)\b(.*)$/s.exec(
        block,
      );
    if (!m) continue;
    const [, kind, rest] = m;
    const collapsed = rest.replace(/\s+/g, " ").trim();

    if (kind === "cssproperty" || kind === "cssprop") {
      out.cssproperty = true;
      const nm = /^(--[\w-]+)/.exec(collapsed);
      if (nm) out.csspropertyName = nm[1];
    } else if (kind === "cssclass") {
      out.cssclass = true;
      const nm = /^(\.?[\w-]+)/.exec(collapsed);
      if (nm) out.cssclassName = nm[1].replace(/^\./, "");
    } else if (kind === "syntax") {
      out.syntax = collapsed || undefined;
    } else if (kind === "default") {
      out.defaultValue = collapsed || undefined;
    } else if (kind === "summary") {
      out.summary = collapsed || undefined;
    } else if (kind === "element") {
      const em = /^([\w-]+)/.exec(collapsed);
      if (em) out.element = em[1];
    } else if (kind === "internal" || kind === "ignore") {
      out.internal = true;
    }
  }
  return out;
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

/**
 * Peek at the next meaningful CSS construct after a comment.
 * Skips whitespace and `//` / `/* *\/` comments.
 */
function peekNextConstruct(after) {
  let i = 0;
  while (i < after.length) {
    if (/\s/.test(after[i])) {
      i++;
      continue;
    }
    if (after.startsWith("//", i)) {
      const nl = after.indexOf("\n", i);
      i = nl < 0 ? after.length : nl + 1;
      continue;
    }
    if (after.startsWith("/*", i)) {
      const end = after.indexOf("*/", i + 2);
      i = end < 0 ? after.length : end + 2;
      continue;
    }
    break;
  }
  const slice = after.slice(i);

  const prop = /^(--[\w-]+)\s*:\s*([^;]+);/.exec(slice);
  if (prop) {
    return {
      kind: "custom-property",
      name: prop[1],
      value: prop[2].replace(/\s+/g, " ").trim(),
    };
  }

  // `&:has(...) .raised`, `&.raised`, `.raised`, `super-input.raised`
  const classMatch =
    /^&?\.([\w-]+)\b/.exec(slice) ||
    /^[^\{;]*?\.([\w-]+)\s*[,\{]/.exec(slice);
  if (classMatch) {
    return { kind: "class", name: classMatch[1] };
  }

  return null;
}

/**
 * Merge CSS-derived docs onto a CEM declaration.
 * CSS entries win on name conflict with existing `cssProperties`.
 */
export function mergeCssDocsIntoDeclaration(decl, cssApi) {
  if (!decl || !cssApi) return;

  if (cssApi.cssProperties?.length) {
    const byName = new Map(
      (decl.cssProperties ?? []).map((p) => [p.name, { ...p }]),
    );
    for (const p of cssApi.cssProperties) {
      byName.set(p.name, { ...(byName.get(p.name) ?? {}), ...p });
    }
    decl.cssProperties = [...byName.values()];
  }

  if (cssApi.cssClasses?.length) {
    decl._nucleus = decl._nucleus ?? {};
    const byName = new Map(
      (decl._nucleus.cssClasses ?? []).map((c) => [c.name, { ...c }]),
    );
    for (const c of cssApi.cssClasses) {
      byName.set(c.name, { ...(byName.get(c.name) ?? {}), ...c });
    }
    decl._nucleus.cssClasses = [...byName.values()];
  }
}
