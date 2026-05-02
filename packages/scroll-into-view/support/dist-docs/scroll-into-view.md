# `<scroll-into-view>`

**Tag:** `<scroll-into-view>`

## Installation

`@excom-dev/scroll-into-view` v1.0.4

```bash
pnpm add @excom-dev/scroll-into-view
```

```bash
npm install @excom-dev/scroll-into-view
```

```bash
yarn add @excom-dev/scroll-into-view
```

### Import

```ts
import "@excom-dev/scroll-into-view";
```

```css
@import "@excom-dev/scroll-into-view/scroll-into-view.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `target-ref` | `string` | CSS selector of element to scroll to. Defaults to self. |  |
| `scroll-align` | `tokenlist` | Two tokens `<inline> <block>` (x and y, respectively) controlling how the target aligns inside the scrollport. Each token is `start`, `center`, `end`, `nearest`, or `none` (skip alignment on that axis). Defaults to `nearest start`. |  |
| `scroll-offset` | `tokenlist` | Two pixel offsets `<x> <y>` applied after alignment. Defaults to `0 0`. For instance: useful for leaving room for a sticky header or sidebar. |  |
| `scroll-behavior` | `string` | Scroll animation: `auto`, `smooth`, or `instant`. Defaults to `auto`. |  |
| `if-needed` | `boolean` | Only scroll if the target isn't already fully visible. |  |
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
