# quark-sheet

Drop a Quark sheet next to your markup — bind, render, and react without a component runtime.

<include-content data-demo="simple"></include-content>

## Features

- **Sibling scope** Sheet + targets share a parent — Quark watches that host
- **Inline or remote** Paste Quark in the element, or load `src-url`
- **JS helpers** `default-module` for expression callouts
- **Lifecycle state** `is-loading` / `is-success` / `is-error` + matching events
- **Auto (un)register** Connect registers; disconnect tears down cleanly

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Place `<quark-sheet>` under the same parent as the elements it should orchestrate.
Inline Quark text is enough for most apps.

```html
<section>
  <quark-sheet>
    details[open] [bind-status] { content: "Open"; }
    details:not([open]) [bind-status] { content: "Closed"; }
  </quark-sheet>
  <details>
    <summary>Panel</summary>
    <span bind-status></span>
  </details>
</section>
```

Language details live in the [`quark`](/packages/quark) docs.

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Provider data

`data()` reads a Nucleus provider on success and fills a title.

<include-content data-demo="provider"></include-content>
