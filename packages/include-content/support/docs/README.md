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
