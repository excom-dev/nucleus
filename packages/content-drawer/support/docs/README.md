# content-drawer

Slide-in drawer panel for nav menus, filters, and side panels — any edge.

<include-content data-demo="simple"></include-content>

## Features

- **Any edge** Left (default), right, top, or bottom via `from-side`
- **Event-driven** Open / close / toggle with `<event-handler>`
- **Modal dismiss** Outside click + Escape via `is-modal`
- **Dismiss overlay** Pair with `<content-drawer-overlay>` for a scrim
- **Layout modes** Overlay (default), `.relative`, `.sticky`, or `.fixed`

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Put content inside `<content-drawer>` and fire `content-drawer-open`,
`content-drawer-close`, or `content-drawer-toggle` at it. Its parent
automatically becomes `position: relative; overflow: hidden`, so give the
parent a real size along the drawer's axis.

```html
<event-handler role="button" target-ref=":scope + content-drawer" fire-event="content-drawer-toggle">
  Toggle drawer
</event-handler>
<content-drawer>
  <nav>Menu</nav>
</content-drawer>
```

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Modal dismiss

`is-modal` closes the drawer on outside click or Escape. Place
`<content-drawer-overlay>` as the immediate next sibling after
`<content-drawer>` for a dismissible backdrop.

<include-content data-demo="modal"></include-content>

#### From the right

`from-side="right"` slides from the right edge instead of the default
left.

<include-content data-demo="from-side"></include-content>
