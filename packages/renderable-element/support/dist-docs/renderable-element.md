# RenderableElement

**Kind:** Nucleus mixin (composition base — not a registered element).

## Installation

`@excom-dev/renderable-element` v1.0.3

```bash
pnpm add @excom-dev/renderable-element
```

```bash
npm install @excom-dev/renderable-element
```

```bash
yarn add @excom-dev/renderable-element
```

### Import

```ts
import { /* … */ } from "@excom-dev/renderable-element";
```

## API

### Options

| Name | Type | Description |
| --- | --- | --- |
| `host-ref` | `string` | - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. |
