# nucleus-quark-highlighter

VS Code syntax highlighting for Quark sheets and Nucleus-style HTML — `.quark` files, `<quark-sheet>` bodies, and kebab custom elements / attributes.

## Features

- **Quark language** TextMate grammar for `.quark` (SCSS-familiar folding / comments)
- **Embedded sheets** Highlight Quark inside `<quark-sheet>` in HTML
- **Custom elements** Distinct scopes for hyphenated tags and attributes
- **Local `.vsix`** Package and install from the monorepo

## Installation

This is a **VS Code extension**, not an app runtime dependency. From the package directory:

```bash
# requires `@vscode/vsce` if you need to rebuild the .vsix
vsce package
code --uninstall-extension undefined_publisher.nucleus-quark-highlighter
code --install-extension nucleus-quark-highlighter-*.vsix
```

A prebuilt `nucleus-quark-highlighter-0.0.1.vsix` may already be in the package
root — you can install that file directly with `code --install-extension`.

## Usage

After install:

1. Open a `.quark` file — language mode **Quark**
2. Open HTML that contains `<quark-sheet>…</quark-sheet>` — the sheet body uses
   Quark highlighting
3. Custom elements / kebab attributes in HTML get dedicated scopes

```html
<quark-sheet>
  provider-fetch[is-success] {
    $items: data(&).body;
    ul { content: iterate($items); }
  }
</quark-sheet>
```

Optional settings (`languageQuark.useSeparator`,
`languageQuark.useBuiltinFunctions`) live under VS Code's Quark language
configuration.
