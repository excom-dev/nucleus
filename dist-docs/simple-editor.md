# `<simple-editor>`

**Tag:** `<simple-editor>`

## Installation

`@excom-dev/simple-editor` v1.0.0

```bash
pnpm add @excom-dev/simple-editor
```

```bash
npm install @excom-dev/simple-editor
```

```bash
yarn add @excom-dev/simple-editor
```

### Import

```ts
import "@excom-dev/simple-editor";
```

## API

### Options

| Name | Type | Description |
| --- | --- | --- |
| `file-language` | `string` | Shiki language id used to highlight the textarea contents. Defaults to `html`. When `language-grammar` is set, the loaded TextMate grammar is registered under this id. |
| `language-grammar` | `string` | URL of a TextMate grammar JSON file. When set, the grammar is fetched once and registered under the `file-language` id so any non-builtin language (e.g. `quark`) can be highlighted without modifying this element. |
| `editor-theme` | `string` | Shiki theme id used to style highlighted tokens. Defaults to `github-dark`. |
| `src-file` | `string` | URL whose text content is fetched and used as the initial editor value. The fetched text replaces the textarea's current value whenever this attribute is set or changes. |

### Expected Children

| Relationship | Selector | Required | Description |
| --- | --- | --- | --- |
| `textarea` | descendant | no | Optional native `<textarea>`. If omitted, one is created and appended automatically. |

## Guide

# simple-editor

`<simple-editor>` is a tiny code editor: a native `<textarea>` stacked on top of a
[Shiki](https://shiki.style/)-rendered highlight overlay. The textarea stays
native, so focus, selection, IME, accessibility, and the DOM API behave exactly
as `<textarea>` does. The overlay simply paints the same text again, but with
tokens colored.

Use it whenever you need an editable code surface in plain HTML, without
pulling in Monaco or CodeMirror.

## Basic usage

Pass a `<textarea>` child. Its value is the editor's initial content.

```html
<simple-editor>
  <textarea>&lt;p&gt;hello&lt;/p&gt;</textarea>
</simple-editor>
```

If you omit the `<textarea>`, the element creates one automatically.

```html
<simple-editor></simple-editor>
```

## Choosing a language

Set `file-language` to any Shiki language id (default: `html`).

```html
<simple-editor file-language="javascript">
  <textarea>const x = 1;</textarea>
</simple-editor>
```

## Custom languages (e.g. Quark)

To highlight a language Shiki doesn't ship with — like
[Quark](https://github.com/excom-dev/monorepo/tree/main/packages/nucleus-quark-highlighter) —
point `language-grammar` at a TextMate grammar JSON. The grammar is fetched
once and registered under the id you provide via `file-language`.

```html
<simple-editor
  file-language="quark"
  language-grammar="/grammars/quark.tmLanguage.json">
  <textarea>my-element { color: red; }</textarea>
</simple-editor>
```

## Loading the initial value from a URL

Set `src-file` and the element fetches that URL and uses the response body as
the editor's initial value. Useful for documentation demos where the source
lives on disk.

```html
<simple-editor src-file="/demos/super-input/basic.html"></simple-editor>
```

Changing `src-file` re-fetches.

## Reacting to edits

The element fires `simple-editor-change` on every textarea `input`, with the
current value in `event.detail.value`. Pair it with `<event-handler>` to
re-render a preview without writing JavaScript:

```html
<event-handler
  listen-for="simple-editor-change"
  delay-ms="500"
  is-debounced
  fire-event="my-preview-reload"
  target-ref="#preview">
  <simple-editor>
    <textarea>&lt;super-input auto-label&gt;...&lt;/super-input&gt;</textarea>
  </simple-editor>
</event-handler>
```

## Theming

Set `editor-theme` to any Shiki theme id (default: `github-dark`).

```html
<simple-editor editor-theme="github-light"></simple-editor>
```
