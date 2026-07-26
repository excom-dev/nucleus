# `<dialog-anchor>`

**Tag:** `<dialog-anchor>`

## Installation

`@excom-dev/dialog-anchor` v1.0.5

```bash
pnpm add @excom-dev/dialog-anchor
```

```bash
npm install @excom-dev/dialog-anchor
```

```bash
yarn add @excom-dev/dialog-anchor
```

### Import

```ts
import "@excom-dev/dialog-anchor";
```

```css
@import "@excom-dev/dialog-anchor/dialog-anchor.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `target-ref` | `string` | CSS selector for the `<dialog>` to toggle. If omitted, the element toggles the nearest ancestor `<dialog>`. |  |
| `is-modal` | `boolean` | Open the dialog as a modal (blocks the rest of the page) instead of a non-modal popover. |  |
| `listen-for` | `tokenlist` | Space-separated list of event names to listen for on the element. Defaults to `click` when unset. | `@excom-dev/listenable-element` |
| `listen-for-lifecycle` | `tokenlist` | Space-separated list of lifecycle names to listen for. Valid values are `connected`, `disconnected`, and `adopted`. | `@excom-dev/listenable-element` |
| `listen-once` | `boolean` | When set, every distinct event name in `listen-for` and every lifecycle in `listen-for-lifecycle` are only handled once. Subsequent occurrences are silently dropped. | `@excom-dev/listenable-element` |
| `selector-filter` | `string` | CSS selector used to filter events by `event.target`. Only events whose target matches will be handled. | `@excom-dev/listenable-element` |
| `keycode-filter` | `tokenlist` | Space-separated list of keyboard keys (case-insensitive) that `KeyboardEvent`s must match to be handled. Compared against `event.key.toLowerCase()`. Empty or unset disables the filter. | `@excom-dev/listenable-element` |
| `pathname-filter` | `tokenlist` | Space-separated list of `location.pathname` values that must include the current URL for to be handled. Empty or unset disables the filter — useful for route-aware behaviors without adding extra route components. | `@excom-dev/listenable-element` |
| `prevent-default` | `boolean` | Calls `preventDefault()` on every matched event. Lifecycle events ignore this flag. | `@excom-dev/listenable-element` |
| `stop-propagation` | `boolean` | Calls `stopPropagation()` on every matched event. Lifecycle events ignore this flag. | `@excom-dev/listenable-element` |
| `vibrate-ms` | `number` | If set, calls `navigator.vibrate(vibrateMs)` whenever the element handles a matched event. A value of `0` (e.g. `vibrate-ms=""`) is treated as the default 20ms pulse. | `@excom-dev/listenable-element` |
| `delay-ms` | `number` | Delays handling of matched events by this many milliseconds. | `@excom-dev/listenable-element` |
| `is-debounced` | `boolean` | When set together with `delay-ms`, coalesces a burst of events into a single trailing call after the delay elapses with no further events. Equivalent to a standard debounce. | `@excom-dev/listenable-element` |

## Guide

```html
<dialog id="my-dialog">
  <span>This is a dialog</span>
  <dialog-anchor>Close Dialog</dialog-anchor>
</dialog>

<dialog-anchor target-ref="#my-dialog" is-modal> Open Dialog </dialog-anchor>
```
