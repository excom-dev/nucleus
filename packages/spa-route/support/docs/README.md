`@excom-dev/spa-route` is the SPA primitive for excom's component model.
It ships three elements that work together:

- **`<spa-manager>`** — coordinates a group of routes. Batches their
  render / unrender into a single `document.startViewTransition()` per
  navigation, re-emits navigation lifecycle events, and (optionally)
  handles touch edge-swipe back / forward.
- **`<spa-route>`** — one screen. Activates and renders its
  `<template>` whenever the current URL matches `route-href`, then
  unrenders on the way out.
- **`<spa-a>`** — a routing-aware link. Uses `uikitRouter` for
  navigation instead of the browser's default, and reflects whether
  its `route-href` is the active URL so you can style it.

> The live demos below use `route-href` paths under `/__demo/...` so
> they don't collide with the docs site's own routes. Clicking a link
> still updates the URL — use your browser's back button to return to
> this page.

## A minimal SPA

<live-demo src="spa-route/minimal"></live-demo>

The CSS rule that styles the active link is the standard pattern:

```css
spa-a[is-active] {
  font-weight: bold;
  pointer-events: none;
}
```

## Active and outgoing styling

Both `<spa-a>` and `<spa-route>` expose `is-active` and `was-active`
attributes. `was-active` is set briefly during a navigation away,
which is enough to drive an exit animation:

```css
spa-route { transition: opacity 0.2s; }
spa-route:not([is-active]):not([was-active]) { opacity: 0; }
spa-route[was-active] { opacity: 0; }
```

For richer transitions, prefer the View Transition API — see below.

## Nested and fallback routes

Use `match-nested` to keep a layout mounted under its child routes,
and `is-fallback` for a 404 catch-all that only activates when no
preceding sibling matched. Click "Missing page" in the demo to see
the fallback fire.

<live-demo src="spa-route/nested-fallback"></live-demo>

## Programmatic navigation

`<spa-a>` covers most cases declaratively. Use `route-action="back"` /
`"forward"` to walk history, and `route-action="replace"` to swap the
current entry instead of pushing a new one.

<live-demo src="spa-route/programmatic-nav"></live-demo>

For navigation from JavaScript, use `uikitRouter` directly:

```ts
import { uikitRouter } from "@excom-dev/uikit-router";

uikitRouter.pushState({ url: "/users/42", title: "User 42" });
```

## View Transitions

`<spa-manager>` automatically wraps every navigation in
`document.startViewTransition()` (where supported and not opted out).
Style the transition with the standard `::view-transition-*`
pseudo-elements; CSS-side `view-transition-name` declarations on
shared elements drive cross-route morphs.

```css
::view-transition-old(root),
::view-transition-new(root) {
  animation-duration: 0.25s;
}

/* opt a single navigation type out */
::view-transition-group(root):active-view-transition-type(route-back) {
  animation: none;
}
```

Per-link transition types can be set via `transition-types` on the
link, and a route can opt out entirely with `no-transition`.

## Touch edge-swipe navigation

```html
<spa-manager overscroll-behavior-x="navigate"></spa-manager>
```

On touch devices, horizontal drags from within `overscroll-x-threshold`
pixels of the left or right edge trigger `router.back()` /
`router.forward()`. Use `overscroll-behavior-x="none"` to suppress the
browser's default overscroll without navigating.

## Scroll restoration

Forward navigations restore the recorded scroll position with
`scroll-behavior` (default `instant`); back navigations snap
immediately. Override on a per-route basis:

```html
<!-- never adjust scroll on entry -->
<spa-route route-href="/keep-position" preserve-forward-scroll>
  <template>...</template>
</spa-route>

<!-- ignore the saved back-scroll position -->
<spa-route route-href="/users/:id" reset-back-scroll>
  <template>...</template>
</spa-route>
```

## Loading remote screens

Each `<spa-route>` inherits `template-ref` from
`@excom-dev/renderable-element`, so a screen can be a remote HTML
fragment — useful for code-splitting screens by URL.

```html
<spa-route
  route-href="/big-screen"
  template-ref="/screens/big-screen.html"
  pre-fetch="idle"
></spa-route>
```
