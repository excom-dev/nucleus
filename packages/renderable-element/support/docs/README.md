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
