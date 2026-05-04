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
| `template-ref` | `string` | Selector or URL used to resolve the source `<template>`. Defaults to `":scope > template"`, which picks up the first direct `<template>` child. Accepts any value supported by `resolveTemplateContent`: in-document CSS selectors, remote URLs (fetched on demand), etc. Changing it mid-flight aborts the previous request and reloads. |
| `bypass-cache` | `boolean` | When set, the underlying template fetch skips the in-memory response cache and forces a fresh network round-trip. Only meaningful for `template-ref` values that resolve to a URL. |
| `pre-fetch` | `string` | Controls when the template is fetched, independently of when it is rendered. One of `lazy` (default — fetch on first activation), `eager` (fetch immediately on attribute set; `pre-fetch=""` is an alias), or `idle` (fetch via `requestIdleCallback`, falling back to a short timeout). |
| `persist-content` | `boolean` | When set, the resolved template node is reused instead of cloned on each render, so any state (form values, scroll position, subtree mutations) survives across unrender / render cycles. Without it, every render imports a fresh copy and the previous subtree is discarded. |
| `host-ref` | `string` | Configures where rendered children land. - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. |
| `rendered-on` | `string` | Name of an event whose dispatch signals that downstream consumers are done reacting to the render (e.g. a parent has finished its view transition). The promise returned from the `render` event's `detail()` thunk only resolves once an event of this name fires on the element. While waiting, `delaying-paint` is set so CSS can hide the element until the paint is committed. |
| `is-active` | `boolean` | Master switch for the render lifecycle. Setting it loads the template (if not already loaded) and renders it into the host; unsetting it unrenders. Subclasses typically toggle this in response to their own conditions (e.g. visibility, route match). |

### State (read-only)

| Name | Type | Description |
| --- | --- | --- |
| `is-loading` | `boolean` | `true` while the template fetch is in flight. |
| `did-load` | `boolean` | `true` once the template has been successfully resolved at least once. Cleared if `template-ref` changes or the template is fully unrendered (without `persist-content`). |
| `is-error` | `boolean` | `true` if the most recent template fetch rejected (excluding `AbortError`). The `error` event fires alongside this. |
| `delaying-paint` | `boolean` | `true` between the `render` event firing and the matching `renderedOn` event resolving. Useful with CSS to hide the element until a coordinated paint is ready (e.g. `:host([delaying-paint]) { display: none; }`). |

### Fires

| Name | Description |
| --- | --- |
| `{tag}-render` | Cancelable. Dispatched when the element becomes active and is about to place template content into the host. `event.detail` is a thunk that performs the load (if not already loaded) and renders the children, returning a Promise that resolves once the corresponding `renderedOn` event fires (or immediately if `renderedOn` is unset). `preventDefault()` to defer rendering and call `event.detail()` later. |
| `{tag}-unrender` | Cancelable. Dispatched when the element becomes inactive. `event.detail` is a thunk that removes the rendered children. `preventDefault()` to defer the removal. |
| `{tag}-did-render` | Dispatched after the template content has actually been placed into the host. |
| `{tag}-did-unrender` | Dispatched after rendered children have been removed from the host. |
| `{tag}-error` | Dispatched when the template promise rejects with anything other than an `AbortError`. |

## Guide

`RenderableElement` is the composition base behind `<include-content>`,
`<spa-route>`, and any other element that needs to defer rendering a
`<template>` until the right moment. It owns the entire load + render
lifecycle so subclasses only have to decide *when* to flip `is-active`.

The demos below use `<include-content>` (the simplest concrete subclass)
to exercise behavior that comes straight from the mixin.

## Building a custom element on top

Compose `RenderableElement` into a Nucleus class and toggle `isActive`
based on whatever signal makes sense — a media query, a websocket
message, an experiment flag, etc. Everything else (template fetch,
caching, render host resolution, lifecycle events) is inherited.

```ts
import { Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";

export const MediaGated = Nucleus.compose([
  RenderableElement,
  Nucleus({
    tag: "media-gated",
    props: {
      mediaQuery: String,
    },
  }),
])
  .onPropChanged("mediaQuery", (el, prev) => {
    prev.mediaQuery && el._mql?.removeEventListener("change", el._sync);
    if (!el.mediaQuery) return { isActive: false };
    el._mql = window.matchMedia(el.mediaQuery);
    el._sync = () => (el.isActive = el._mql.matches);
    el._mql.addEventListener("change", el._sync);
    el._sync();
  });

MediaGated.define();
```

```html
<media-gated media-query="(min-width: 900px)">
  <template>
    <wide-screen-only></wide-screen-only>
  </template>
</media-gated>
```

## Choosing a render host

`host-ref` decides where the template content lands. Unset is the
element's own light DOM; `"shadow"` attaches an open shadow root for
style isolation:

<live-demo src="renderable-element/host-shadow"></live-demo>

`"iframe"` injects an `<iframe>` and renders into its body, isolating
styles, scripts, and the document context entirely:

<live-demo src="renderable-element/host-iframe"></live-demo>

Any other value is treated as a CSS selector — the template lands in
whatever element it resolves to:

<live-demo src="renderable-element/host-selector"></live-demo>

## Hooking the render with view transitions

`render` and `unrender` are dispatched as cancelable events whose
`detail` is the actual update thunk. A parent can `preventDefault()` to
take ownership of *when* the DOM mutation happens — exactly how
`<spa-manager>` batches sibling routes into a single
`document.startViewTransition()` call.

<live-demo src="renderable-element/render-event"></live-demo>

For a coordinated multi-element transition, pair this with
`rendered-on` so `delaying-paint` stays set on the element until your
transition has actually committed:

```html
<media-gated rendered-on="my-app-paint" media-query="(min-width: 900px)">
  <template>...</template>
</media-gated>
```

```css
media-gated[delaying-paint] {
  display: none;
}
```

## Persisting content across cycles

Without `persist-content` (the default), every activation imports a
fresh clone of the template — any subtree state is lost on unrender.
With `persist-content`, the resolved template node is reused, so form
values, scroll position, and other live state survive:

<live-demo src="renderable-element/persist-content"></live-demo>

## Loading strategies

`pre-fetch` controls *when* the template is fetched, separately from
when it's rendered:

```html
<!-- default: fetch on first activation -->
<my-el></my-el>

<!-- pre-warm immediately on attribute set -->
<my-el pre-fetch="eager"></my-el>

<!-- backfill on idle -->
<my-el pre-fetch="idle" template-ref="/fragments/hero.html"></my-el>
```

Pair with `bypass-cache` for revalidation when the element activates
multiple times.

## Demo sources

### host-iframe

```html
<p>Rendering into an injected <code>&lt;iframe&gt;</code> isolates styles, scripts, and the document context entirely.</p>

<style>
  .iframe-demo include-content {
    display: block;
    border: 1px dashed currentColor;
    padding: 8px;
  }
  .iframe-demo include-content > iframe {
    width: 100%;
    height: 140px;
    border: none;
    background: white;
  }
</style>

<div class="iframe-demo">
  <include-content is-active host-ref="iframe">
    <template>
      <style>
        body { font-family: system-ui; padding: 12px; color: #333; }
        h4 { color: navy; margin: 0 0 4px; }
      </style>
      <h4>Hello from inside the iframe</h4>
      <p>This subtree was rendered into <code>iframe.contentDocument.body</code>.</p>
    </template>
  </include-content>
</div>
```

### host-selector

```html
<p>Any other <code>host-ref</code> value is treated as a CSS selector. The element renders its template into whatever the selector resolves to.</p>

<style>
  .selector-demo {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .selector-demo .mount-point {
    border: 1px dashed currentColor;
    padding: 8px;
    min-height: 80px;
  }
</style>

<div class="selector-demo">
  <div>
    <strong>Source element:</strong>
    <include-content is-active host-ref=".sidebar-mount">
      <template>
        <p>I render into <code>.sidebar-mount</code> →</p>
      </template>
    </include-content>
  </div>
  <div>
    <strong>Mount target:</strong>
    <div class="mount-point sidebar-mount"></div>
  </div>
</div>
```

### host-shadow

```html
<p>Two <code>&lt;include-content&gt;</code> elements rendering the same template into different hosts. The shadow-root version is style-isolated.</p>

<style>
  .host-demo include-content {
    display: block;
    border: 1px dashed currentColor;
    padding: 8px;
    margin: 8px 0;
  }
  /* this rule cannot reach into a shadow root */
  .host-demo h4 { color: rebeccapurple; }
</style>

<div class="host-demo">
  <strong>Light DOM (default):</strong>
  <include-content is-active>
    <template>
      <h4>I'm rebeccapurple</h4>
      <p>Light-DOM children inherit the host page's CSS.</p>
    </template>
  </include-content>

  <strong>Shadow DOM (<code>host-ref="shadow"</code>):</strong>
  <include-content is-active host-ref="shadow">
    <template>
      <style>h4 { color: tomato; }</style>
      <h4>I'm tomato — outer styles can't touch me</h4>
      <p>Encapsulated inside an attached shadow root.</p>
    </template>
  </include-content>
</div>
```

### persist-content

```html
<p>Type into both inputs, then toggle them off and on. The right side
keeps its value because <code>persist-content</code> reuses the same
template node instead of cloning a fresh copy each render.</p>

<style>
  .persist-demo {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .persist-demo include-content {
    display: block;
    border: 1px dashed currentColor;
    padding: 8px;
    margin-top: 4px;
  }
</style>

<div class="persist-demo" id="persist-host">
  <div>
    <strong>Default (cloned each render):</strong>
    <label>
      <input type="checkbox" data-target="#cloned" checked />
      Active
    </label>
    <include-content id="cloned" is-active>
      <template>
        <input type="text" placeholder="Type, then toggle off + on" />
      </template>
    </include-content>
  </div>

  <div>
    <strong><code>persist-content</code>:</strong>
    <label>
      <input type="checkbox" data-target="#persisted" checked />
      Active
    </label>
    <include-content id="persisted" is-active persist-content>
      <template>
        <input type="text" placeholder="Type, then toggle off + on" />
      </template>
    </include-content>
  </div>
</div>

<script>
  (() => {
    document.querySelectorAll("#persist-host input[type=checkbox]").forEach((cb) => {
      cb.addEventListener("change", () => {
        document
          .querySelector(cb.dataset.target)
          .toggleAttribute("is-active", cb.checked);
      });
    });
  })();
</script>
```

### render-event

```html
<p>Toggle the checkbox to activate the element. The cancelable
<code>include-content-render</code> event is intercepted, the actual
DOM mutation is wrapped in <code>document.startViewTransition()</code>,
and a parent listener can defer or skip the render entirely.</p>

<style>
  .render-event-demo {
    border: 1px solid var(--border, #444);
    padding: 12px;
    border-radius: 4px;
  }
  .render-event-demo include-content {
    display: block;
    margin-top: 8px;
    padding: 8px;
    border: 1px dashed currentColor;
  }
  .render-event-demo include-content > article {
    background: rgba(255, 200, 80, 0.15);
    padding: 12px;
    view-transition-name: render-demo-card;
  }
  ::view-transition-old(render-demo-card),
  ::view-transition-new(render-demo-card) {
    animation-duration: 350ms;
  }
</style>

<div class="render-event-demo" id="render-event-host">
  <label>
    <input type="checkbox" id="toggle-active" />
    Active
  </label>

  <include-content id="render-target">
    <template>
      <article>
        <h4>Just rendered (with a view transition)</h4>
        <p>The host swallowed the default render and ran it through <code>startViewTransition</code>.</p>
      </article>
    </template>
  </include-content>
</div>

<script>
  (() => {
    const host = document.querySelector("#render-event-host");
    const target = host.querySelector("#render-target");
    const toggle = host.querySelector("#toggle-active");

    target.addEventListener("include-content-render", (e) => {
      if (!document.startViewTransition) return;
      e.preventDefault();
      document.startViewTransition(() => e.detail());
    });
    target.addEventListener("include-content-unrender", (e) => {
      if (!document.startViewTransition) return;
      e.preventDefault();
      document.startViewTransition(() => e.detail());
    });

    toggle.addEventListener("change", () => {
      target.toggleAttribute("is-active", toggle.checked);
    });
  })();
</script>
```
