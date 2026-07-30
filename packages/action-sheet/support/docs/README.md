# action-sheet

Slide-in sheets for confirmations, forms, and filters — bottom, side, or peek levels.

<include-content data-demo="simple"></include-content>

## Features

- **Bottom / side sheets** Slide from bottom, top, left, or right
- **Peek levels** Full, half, or peek via `is-open`
- **Event-driven** Open / close / toggle with `<event-handler>`
- **Auto-dismiss** `disappear-after` for toast-style confirmations
- **Singleton groups** One open sheet per `singleton-name`

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Put content inside `<action-sheet>` and fire `action-sheet-open`,
`action-sheet-close`, or `action-sheet-toggle` at it.

```html
<action-sheet id="confirm">Saved!</action-sheet>
<event-handler target-ref="#confirm" fire-event="action-sheet-open">
  Show confirmation
</event-handler>
```

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Peek levels

`action-sheet-open` with `detail-is-open` sets the level — `0` full, `1` half, `2` peek. Close fires `action-sheet-close`. The exact heights of each level is configurable through CSS variables.

<include-content data-demo="levels"></include-content>

#### Auto-dismiss

`disappear-after` closes the sheet after N seconds — useful for success
toasts.

<include-content data-demo="disappear"></include-content>

#### Side sheet

`from-side` slides from left / right / top instead of the default bottom.

<include-content data-demo="from-side"></include-content>

#### Singleton group

Sheets sharing `singleton-name` — opening one closes the other.

<include-content data-demo="singleton"></include-content>
