# dom-observer

`<dom-observer>` resolves a target element by CSS selector and fires a
`dom-observer-change` event whenever that element mutates. It renders nothing
of its own — pair it with `<event-handler>` (or hook into the event from
Quark/JS) to react to the changes declaratively.

## Basic usage

Point `target-ref` at any selector. The observer fires
`dom-observer-change` on every attribute, child, or text mutation:

```html
<dom-observer target-ref="#watched"></dom-observer>

<event-handler listen-for="dom-observer-change" target-ref="#log">
  <!-- runs every time `#watched` mutates -->
</event-handler>
```

`event.detail.mutations` is the underlying `MutationRecord[]` from the
browser's `MutationObserver`, plus an initial empty `mutations` array fired
when the target is first resolved so listeners can rebuild from current
state on attach.

## Waiting for the target to exist

If nothing matches `target-ref` at connect time, `<dom-observer>` watches the
document for one to appear and then switches over automatically. No glue
needed:

```html
<dom-observer target-ref="article#late"></dom-observer>
```

## Observing a `<template>`

A `<template>` element's authored content lives on its `.content`
`DocumentFragment`, *not* as DOM descendants of the `<template>` itself.
`<dom-observer>` handles this transparently: when the resolved target is a
`<template>`, mutations to both the element and its `.content` flow through
the same `dom-observer-change` stream.

```html
<template id="rows">
  <li>seed</li>
</template>

<dom-observer target-ref="#rows"></dom-observer>
```

## Cleanup

The element manages its observers itself: it disconnects them on
disconnection (unless it's mid-move) and reconnects on the next mount. Use
it freely inside other dynamic content.
