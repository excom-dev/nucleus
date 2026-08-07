# nucleus

Define typed custom elements with effect-based lifecycles — props, events, and compose without rewriting the Custom Elements boilerplate.

## Features

- **Declarative factory** `Nucleus({ tag, props }).… .define()`
- **Typed props** Primitives reflect to attributes; objects / arrays / elements / promises stay on the instance
- **Effect returns** Lifecycles / methods return POJOs that set props, emit, listen, and style
- **Fine-grained reactions** `onPropSet` / `Unset` / `Changed` / `onEffect`
- **Events & broadcasts** Prefixable custom events, default actions, channel broadcasts
- **Compose** Stack builders (`Nucleus.compose`) for mixin-style packages
- **Render root** Optional light or shadow host for slotted content
- **Devtools** `attachDevtools` / `n-debug` effect tracing

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

```ts
import { Nucleus } from "@excom-dev/nucleus";

export const HelloWorld = Nucleus({
  tag: "hello-world",
  props: {
    name: { type: String, defaultValue: () => "world" },
  },
})
  .onConnected(({ name }) => ({
    // effects are declarative instructions, not imperative mutations
    textContent: `Hello, ${name}!`,
  }))
  .onPropChanged("name", ({ name }) => ({
    textContent: `Hello, ${name}!`,
  }));

HelloWorld.define();
```

```html
<hello-world name="Nucleus"></hello-world>
```

### Props

Shorthand constructors reflect primitives to kebab-case attributes. Rich config
adds defaults, validation, and custom serialize / deserialize.

```ts
Nucleus({
  tag: "meter-read",
  props: {
    label: String, // reflects ↔ `label`
    count: Number, // reflects ↔ `count`
    open: Boolean, // presence attribute
    tags: DOMTokenList, // space-separated tokens
    // non-reflecting by default:
    payload: Object,
    items: Array,
    // rich config:
    max: {
      type: Number,
      defaultValue: () => 100,
      isValid: (n) => n > 0,
    },
  },
});
```

Built-in instance props: `isMounted`, `isMoving`, `isAdopted`, `wasMounted`,
`renderRoot`.

### Lifecycles

Chain `.on*` handlers. Return an **effect** (POJO of instructions). Prefer
effects over mutating the element directly.

```ts
Nucleus({ tag: "panel-host", props: { title: String } })
  .onConstructed(() => ({ /* before connect */ }))
  .onConnected(({ title }) => ({
    emit: ["panel-host-ready"],
    style: { display: "block" },
  }))
  .onDisconnected(() => ({
    /* tear down; `isMoving` is set during parent moves */
  }))
  .onAdopted(() => ({}))
  .onError((_el, err) => {
    console.error(err);
  });
```

### Prop reactions

```ts
Nucleus({ tag: "echo-field", props: { value: String } })
  .onPropSet("value", ({ value }) => ({
    /* fired when value becomes defined */
    "aria-valuetext": value,
  }))
  .onPropUnset("value", () => ({
    "aria-valuetext": null,
  }))
  .onPropChanged("value", ({ value }) => ({
    /* any change after mount, including unset → set */
    "data-value": value,
  }))
  // react to *any* prop change that participated in the batch:
  .onEffect(["value"], (el, changed) => ({
    emit: ["echo-field-change", { detail: { changed } }],
  }));
```

A handler must not set the same prop it is reacting to (avoids loops).

### Methods as effectors

```ts
Nucleus({ tag: "counter-el", props: { count: Number } })
  .defineMethods({
    increment: ({ count }) => ({
      count: (count ?? 0) + 1,
      returns: (count ?? 0) + 1, // value returned to the caller
    }),
  })
  .define();

// el.increment() → number
```

### Events, default actions, broadcasts

```ts
Nucleus({
  tag: "save-button",
  props: {},
  events: {
    // becomes `save-button-save` when prefixWithTag is true (default for
    // many packages — check per-element docs)
    save: { prefixWithTag: true },
  },
  broadcasts: {
    "app-toast": {},
  },
})
  .onEvent("save-button-save", (_el, e) => {
    /* runs for every listener phase before default action */
  })
  .onEventDefault("save-button-save", () => ({
    /* skipped if e.preventDefault() was called synchronously */
    broadcast: ["app-toast", { detail: { message: "Saved" } }],
  }))
  .onBroadcast("app-toast", (_el, e) => {
    /* Cross-instance channel */
  })
  .onConnected(() => ({
    emit: ["save-button-save", { detail: { id: 1 } }],
  }));
```

### Promise props

```ts
Nucleus({
  tag: "lazy-data",
  props: {
    srcPromise: Promise,
    data: Object,
  },
})
  .onConnected(() => ({
    srcPromise: fetch("/api/item").then((r) => r.json()),
  }))
  .onPromiseResolved("srcPromise", (_el, result) => ({
    srcPromise: null,
    data: result.srcPromise,
  }))
  .onPromiseRejected("srcPromise", () => ({ srcPromise: null }))
  .onPromiseCanceled("srcPromise", () => ({ srcPromise: null }));
```

### Compose

Stack builders — the pattern behind Abortable / Fetchable / Renderable bases
and packages like `<include-content>`.

```ts
const Base = Nucleus({
  tag: "noop-tag",
  props: { disabled: Boolean },
});

export const FancyButton = Nucleus.compose([
  Base,
  Nucleus({
    tag: "fancy-button",
    props: { label: String },
  }),
]).onConnected(({ label, disabled }) => ({
  textContent: label,
  "aria-disabled": disabled ? "true" : null,
}));

FancyButton.define();
```

### Render root / shadow

```ts
Nucleus({
  tag: "icon-host",
  props: {},
  shadow: { mode: "open" }, // or renderRoot: { tag: "div", ... }
}).onConnected(({ renderRoot }) => ({
  // write into renderRoot when using a custom light render host
}));
```

### Debug

In development, put `n-debug` on an element. Effects returned from lifecycles
are pushed to `element._n_.debug.effects`. Attach the browser extension hook
with `Nucleus.attachDevtools()`.

```html
<hello-world n-debug name="debug"></hello-world>
```

### Examples

#### Minimal define

```ts
import { Nucleus } from "@excom-dev/nucleus";

Nucleus({ tag: "x-badge", props: { text: String } })
  .onPropChanged("text", ({ text }) => ({ textContent: text ?? "" }))
  .define();
```

#### Emit on connect

```ts
Nucleus({ tag: "ready-flag", props: {} })
  .onConnected(() => ({ emit: ["ready-flag-ready"] }))
  .define();
```

#### Child element effect

Assign an element prop, then nest effects under that prop name:

```ts
Nucleus({
  tag: "focus-host",
  props: { inputEl: HTMLInputElement },
})
  .onConnected((el) => ({
    inputEl: el.querySelector("input"),
  }))
  .onPropSet("inputEl", () => ({
    inputEl: {
      addListener: ["focus", () => ({ emit: ["focus-host-focus"] })],
    },
  }));
```
