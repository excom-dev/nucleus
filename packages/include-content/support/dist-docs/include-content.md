# `<include-content>`

**Tag:** `<include-content>`

## Installation

`@excom-dev/include-content` v1.0.3

```bash
pnpm add @excom-dev/include-content
```

```bash
npm install @excom-dev/include-content
```

```bash
yarn add @excom-dev/include-content
```

### Import

```ts
import "@excom-dev/include-content";
```

```css
@import "@excom-dev/include-content/include-content.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `idle-load` | `boolean` | When set and the element is not already active, schedules a one-shot activation via `requestIdleCallback` (with a short timeout fallback). Useful for non-critical content that should be loaded after first paint without blocking it. |  |
| `lazy-load` | `boolean` | When set, the element only activates once it intersects the viewport (or the configured `observer-root`). Pairs with `lazy-unload` to release the rendered subtree again on exit. |  |
| `lazy-unload` | `boolean` | When set, the element deactivates (and unrenders) as soon as it leaves the viewport / `observer-root`. Combine with `lazy-load` for full virtualization, or with eager activation to clean up after a first render. |  |
| `observer-root` | `string` | CSS selector for the IntersectionObserver root. Defaults to the viewport when unset. Resolved with `document.querySelector` at observer creation time. |  |
| `observer-root-margin` | `string` | Forwarded to `IntersectionObserverInit.rootMargin`. Defaults to `"-1px -1px -1px -1px"` so elements positioned exactly at the viewport edge (e.g. via `top: 100vh`) are not considered visible until they actually scroll in. |  |
| `observer-threshold` | `number` | Forwarded to `IntersectionObserverInit.threshold`. Use a value between `0` and `1` to require a fraction of the element to be visible before activating. |  |
| `observer-delay` | `number` | Forwarded to `IntersectionObserverInit.delay` (Intersection Observer v2). Browsers that don't implement v2 ignore it. |  |
| `template-ref` | `string` | Selector or URL used to resolve the source `<template>`. Defaults to `":scope > template"`, which picks up the first direct `<template>` child. Accepts any value supported by `resolveTemplateContent`: in-document CSS selectors, remote URLs (fetched on demand), etc. Changing it mid-flight aborts the previous request and reloads. | `@excom-dev/renderable-element` |
| `bypass-cache` | `boolean` | When set, the underlying template fetch skips the in-memory response cache and forces a fresh network round-trip. Only meaningful for `template-ref` values that resolve to a URL. | `@excom-dev/renderable-element` |
| `pre-fetch` | `string` | Controls when the template is fetched, independently of when it is rendered. One of `lazy` (default — fetch on first activation), `eager` (fetch immediately on attribute set; `pre-fetch=""` is an alias), or `idle` (fetch via `requestIdleCallback`, falling back to a short timeout). | `@excom-dev/renderable-element` |
| `persist-content` | `boolean` | When set, the resolved template node is reused instead of cloned on each render, so any state (form values, scroll position, subtree mutations) survives across unrender / render cycles. Without it, every render imports a fresh copy and the previous subtree is discarded. | `@excom-dev/renderable-element` |
| `host-ref` | `string` | Configures where rendered children land. - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. | `@excom-dev/renderable-element` |
| `rendered-on` | `string` | Name of an event whose dispatch signals that downstream consumers are done reacting to the render (e.g. a parent has finished its view transition). The promise returned from the `render` event's `detail()` thunk only resolves once an event of this name fires on the element. While waiting, `delaying-paint` is set so CSS can hide the element until the paint is committed. | `@excom-dev/renderable-element` |
| `is-active` | `boolean` | Master switch for the render lifecycle. Setting it loads the template (if not already loaded) and renders it into the host; unsetting it unrenders. Subclasses typically toggle this in response to their own conditions (e.g. visibility, route match). | `@excom-dev/renderable-element` |

### Expected Children

| Relationship | Selector | Required | Description |
| --- | --- | --- | --- |
| `template` | child | yes | The source template whose content is rendered when active. Required unless `template-ref` resolves to something other than a child `<template>`. |

### State (read-only)

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `is-loading` | `boolean` | `true` while the template fetch is in flight. | `@excom-dev/renderable-element` |
| `did-load` | `boolean` | `true` once the template has been successfully resolved at least once. Cleared if `template-ref` changes or the template is fully unrendered (without `persist-content`). | `@excom-dev/renderable-element` |
| `is-error` | `boolean` | `true` if the most recent template fetch rejected (excluding `AbortError`). The `error` event fires alongside this. | `@excom-dev/renderable-element` |
| `delaying-paint` | `boolean` | `true` between the `render` event firing and the matching `renderedOn` event resolving. Useful with CSS to hide the element until a coordinated paint is ready (e.g. `:host([delaying-paint]) { display: none; }`). | `@excom-dev/renderable-element` |

### Fires

| Name | Description | Inherited from |
| --- | --- | --- |
| `{tag}-render` | Cancelable. Dispatched when the element becomes active and is about to place template content into the host. `event.detail` is a thunk that performs the load (if not already loaded) and renders the children, returning a Promise that resolves once the corresponding `renderedOn` event fires (or immediately if `renderedOn` is unset). `preventDefault()` to defer rendering and call `event.detail()` later. | `@excom-dev/renderable-element` |
| `{tag}-unrender` | Cancelable. Dispatched when the element becomes inactive. `event.detail` is a thunk that removes the rendered children. `preventDefault()` to defer the removal. | `@excom-dev/renderable-element` |
| `{tag}-did-render` | Dispatched after the template content has actually been placed into the host. | `@excom-dev/renderable-element` |
| `{tag}-did-unrender` | Dispatched after rendered children have been removed from the host. | `@excom-dev/renderable-element` |
| `{tag}-error` | Dispatched when the template promise rejects with anything other than an `AbortError`. | `@excom-dev/renderable-element` |

## Guide

`<include-content>` is the simplest concrete subclass of
`RenderableElement`. Wrap a `<template>` (or point `template-ref` at a
remote fragment) and pick when it should activate: eagerly, on idle, or
on viewport intersection.

## Eager

Renders immediately on connect. Useful when you just want the
`<template>`-wrapped subtree to participate in the document.

<live-demo src="include-content/eager"></live-demo>

## Idle

Defers activation to `requestIdleCallback` (with a short timeout
fallback) so the work happens after first paint.

<live-demo src="include-content/idle"></live-demo>

## Lazy load on intersection

Activates the first time the element scrolls into view. Combine with
`lazy-unload` to unrender again when it leaves — handy for long lists.

<live-demo src="include-content/lazy"></live-demo>

> **Tip:** when lazy-loading, give the element a sensible
> `min-height` / `min-width` so the IntersectionObserver fires at the
> right moment. Otherwise dozens of zero-height placeholders all
> intersect at once.

## Tuning the IntersectionObserver

Scope the observer with `observer-root` (a CSS selector for the scroll
container), tune sensitivity with `observer-root-margin` /
`observer-threshold`, and (where supported) require sustained
visibility via `observer-delay`:

<live-demo src="include-content/observer-tuning"></live-demo>

## Reusing a template by selector

`template-ref` accepts any selector (resolved against the element's
scope). Multiple `<include-content>` elements can render the same
template — useful for de-duplicating markup.

<live-demo src="include-content/template-ref"></live-demo>

## Remote fragments

`template-ref` also accepts a URL: the fragment is fetched on
activation and rendered into the host. Combine with `pre-fetch="idle"`
to warm the cache before the user scrolls into view.

```html
<include-content
  template-ref="/fragments/footer.html"
  lazy-load
  pre-fetch="idle"
></include-content>
```

## Choosing where the content lands (`host-ref`)

By default, the resolved template content is placed into the
`<include-content>` element's own light DOM — it inherits the page's
styles and participates in the surrounding flow.

`host-ref` lets you redirect that content somewhere else.

### Shadow DOM

`host-ref="shadow"` attaches an open shadow root on first render and
places the content there. Use this when you need style isolation —
the surrounding page's CSS can't reach into the rendered subtree.

<live-demo src="include-content/host-shadow"></live-demo>

### Iframe

`host-ref="iframe"` injects an `<iframe>` child and renders into its
`body`. This isolates not just CSS but also the entire document
context: scripts, globals, even the URL bar all behave as a separate
document. Useful for fully sandboxed widgets.

<live-demo src="include-content/host-iframe"></live-demo>

### A separate element by selector

Any other value is treated as a CSS selector and resolved with
`selectOne()` against this element's scope. The template lands in
the selected element's light DOM — handy for portaling content into
a sidebar, a layout slot, or any out-of-tree mount point without
moving the `<include-content>` declaration.

<live-demo src="include-content/host-selector"></live-demo>

## Coordinating with parent transitions

`include-content` inherits the cancelable `render` / `unrender` events
from `RenderableElement`, so any parent (or sibling) can intercept the
update and run it inside a `document.startViewTransition()` if needed.
See `@excom-dev/renderable-element` for the pattern.

## Demo sources

### demo

```html
<main>
    <style>
        main {
            width: 100%;
            position: relative;
            
            #below {
                padding-bottom: 100vh;
            }

            include-content[is-active]> :not(template) {
                border: 1px solid green;
                display: block;
                padding: 5px;
            }
        }
    </style>
    <h2 id="below">Scroll down to demo include-content...</h2>
    When lazy loading include-content, it's strongly recommended to set a min-height/min-width that somewhat matches the
    height/width of the expected content.
    <br>
    Otherwise, if height/width is near-zero, the list of include-content elements will all immediately load when
    scrolled into view, since they'll all be visible at the same time.
    <br>
    Once the first few load their content, the subsequent include-content elements will be pushed off screen, therefore
    unloading them (if lazy-unload is set).
    <include-content is-active>
        <template>
            <span>Normal Content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:first-of-type"></present-element>
    <hr>
    <include-content idle-load>
        <template>
            <span>Idle Content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(2)"></present-element>
    <hr>
    <include-content lazy-load>
        <template>
            <span>Lazy loaded content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(3)"></present-element>
    <hr>
    <include-content lazy-load lazy-unload>
        <template>
            <span>Lazy loaded and</span>
            <span>unloaded content</span>
        </template>
    </include-content>
    <present-element target-ref="main include-content:nth-of-type(4)"></present-element>
    <hr>
    <include-content template-ref="#foo-ref" idle-load lazy-unload></include-content>
    <present-element target-ref="main include-content:nth-of-type(5)"></present-element>
    <hr>
    <template id="foo-ref">
        <span>Selector ref, idle load, lazy unload</span>
    </template>
    <include-content template-ref="/src/components/include-content/demo-url-ref.html" lazy-load pre-fetch="idle"></include-content>
    <present-element target-ref="main include-content:nth-of-type(6)"></present-element>
</main>
```

### demo-url-ref

```html
<span>From url ref, idle pre-fetch, lazy load</span>
```

### eager

```html
<include-content is-active>
  <template>
    <h2>Always visible</h2>
  </template>
</include-content>
```

### host-iframe

```html
<p>Rendering into an injected <code>&lt;iframe&gt;</code> isolates styles, scripts, and the document context entirely from the host page.</p>

<style>
  .host-iframe-demo include-content {
    display: block;
    border: 1px dashed currentColor;
    padding: 8px;
  }
  .host-iframe-demo include-content > iframe {
    width: 100%;
    height: 160px;
    border: none;
    background: white;
  }
</style>

<div class="host-iframe-demo">
  <include-content is-active host-ref="iframe">
    <template>
      <style>
        body { font-family: system-ui; padding: 12px; color: #333; }
        h4 { color: navy; margin: 0 0 4px; }
      </style>
      <h4>Hello from inside the iframe</h4>
      <p>This subtree was rendered into <code>iframe.contentDocument.body</code> — its own <code>document</code>, completely separate from the host page.</p>
    </template>
  </include-content>
</div>
```

### host-selector

```html
<p>Any other <code>host-ref</code> value is treated as a CSS selector. The element renders its template into the light DOM of whatever the selector resolves to (scoped to this element's context).</p>

<style>
  .host-selector-demo {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .host-selector-demo .mount-point {
    border: 1px dashed currentColor;
    padding: 8px;
    min-height: 80px;
  }
  .host-selector-demo .source {
    border: 1px dotted currentColor;
    padding: 8px;
  }
  /* the rendered children inherit page styles since they land in light DOM */
  .host-selector-demo .mount-point h4 { color: seagreen; margin: 0 0 4px; }
</style>

<div class="host-selector-demo">
  <div class="source">
    <strong>Source element:</strong>
    <include-content is-active host-ref=".sidebar-mount">
      <template>
        <h4>I render into <code>.sidebar-mount</code> →</h4>
        <p>Even though my <code>&lt;include-content&gt;</code> lives on the left, the template lands in the box on the right.</p>
      </template>
    </include-content>
    <small><em>(this box stays empty because the children are routed elsewhere)</em></small>
  </div>
  <div>
    <strong>Mount target:</strong>
    <div class="mount-point sidebar-mount"></div>
  </div>
</div>
```

### host-shadow

```html
<p>Two <code>&lt;include-content&gt;</code> elements rendering similar templates into different hosts. The shadow-root version is style-isolated from the page's CSS.</p>

<style>
  .host-shadow-demo include-content {
    display: block;
    border: 1px dashed currentColor;
    padding: 8px;
    margin: 8px 0;
  }
  /* this rule cannot reach into a shadow root */
  .host-shadow-demo h4 { color: rebeccapurple; }
</style>

<div class="host-shadow-demo">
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

### idle

```html
<include-content idle-load>
  <template>
    <article>
      <h3>Backfilled on idle</h3>
      <p>Activated via <code>requestIdleCallback</code> after first paint.</p>
    </article>
  </template>
</include-content>
```

### lazy

```html
<style>
  .lazy-scroller {
    height: 240px;
    overflow: auto;
    border: 1px solid var(--border, #444);
    padding: 12px;
  }
  .lazy-scroller .spacer { height: 280px; }
  .lazy-scroller include-content {
    display: block;
    min-height: 80px;
    background: rgba(120, 200, 255, 0.08);
    border: 1px dashed currentColor;
    padding: 8px;
  }
  .lazy-scroller include-content[is-active] {
    background: rgba(120, 255, 160, 0.15);
  }
</style>

<p><strong>Scroll the box below.</strong> The content reveals itself only when it intersects the scroll viewport, and unmounts again once it scrolls away.</p>

<div class="lazy-scroller">
  <div class="spacer">Scroll down...</div>

  <include-content
    lazy-load
    lazy-unload
    observer-root=".lazy-scroller"
    observer-root-margin="0px"
  >
    <template>
      <h4>I just mounted!</h4>
      <p>Scroll me back out and I'll unmount, then re-mount when you scroll back.</p>
    </template>
  </include-content>

  <div class="spacer">Keep scrolling...</div>
</div>
```

### observer-tuning

```html
<style>
  .observer-scroller {
    height: 200px;
    overflow: auto;
    border: 1px solid var(--border, #444);
    padding: 12px;
  }
  .observer-scroller .spacer { height: 240px; }
  .observer-scroller include-content {
    display: block;
    min-height: 100px;
    background: rgba(120, 200, 255, 0.08);
    border: 1px dashed currentColor;
    padding: 8px;
  }
  .observer-scroller include-content[is-active] {
    background: rgba(255, 200, 120, 0.18);
  }
</style>

<p>Activates only after 25% of the placeholder is visible inside <code>.observer-scroller</code>, and only after staying visible for 100ms.</p>

<div class="observer-scroller">
  <div class="spacer">Scroll down slowly...</div>

  <include-content
    lazy-load
    observer-root=".observer-scroller"
    observer-root-margin="0px 0px 0px 0px"
    observer-threshold="0.25"
    observer-delay="100"
  >
    <template>
      <h4>Tuned activation</h4>
      <p>Required 25% visibility + 100ms dwell time inside the scroll container.</p>
    </template>
  </include-content>

  <div class="spacer">More scrolling...</div>
</div>
```

### template-ref

```html
<template id="hero-template">
  <article style="padding: 12px; border: 1px solid currentColor; border-radius: 4px;">
    <h3>Shared template</h3>
    <p>Both <code>&lt;include-content&gt;</code> elements below render this same template by selector.</p>
  </article>
</template>

<include-content is-active template-ref="#hero-template"></include-content>
<include-content idle-load template-ref="#hero-template"></include-content>
```
