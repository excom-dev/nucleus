/**
 * Shiki LanguageRegistration wrappers for the TextMate grammars in this package.
 * Import into createHighlighter({ langs: [...shikiLangs] }).
 */
import quarkGrammar from "./syntaxes/quark.tmLanguage.json" with { type: "json" };
import htmlCustomElementsGrammar from "./syntaxes/html-custom-elements.tmLanguage.json" with {
  type: "json",
};

/** Standalone Quark (`.quark` / ```quark fences). */
export const quark = {
  ...quarkGrammar,
  name: "quark",
  displayName: "Quark",
  embeddedLangs: ["css"],
};

/**
 * Injection for Nucleus-style HTML: kebab custom elements/attrs + Quark inside
 * `<quark-sheet>`. Applied whenever `html` / `html-derivative` is highlighted.
 */
export const htmlCustomElements = {
  ...htmlCustomElementsGrammar,
  name: "html-custom-elements",
  injectTo: ["text.html.basic", "text.html.derivative"],
  embeddedLangs: ["quark"],
};

export const shikiLangs = [quark, htmlCustomElements];
