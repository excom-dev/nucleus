# ListenableElement

**Kind:** Nucleus mixin (composition base — not a registered element).

## Installation

`@excom-dev/listenable-element` v1.0.4

```bash
pnpm add @excom-dev/listenable-element
```

```bash
npm install @excom-dev/listenable-element
```

```bash
yarn add @excom-dev/listenable-element
```

### Import

```ts
import { /* … */ } from "@excom-dev/listenable-element";
```

## API

### Options

| Name | Type | Description |
| --- | --- | --- |
| `listen-for` | `tokenlist` | Space-separated list of event names to listen for on the element. Defaults to `click` when unset. |
| `listen-for-lifecycle` | `tokenlist` | Space-separated list of lifecycle names to listen for. Valid values are `connected`, `disconnected`, and `adopted`. |
| `listen-once` | `boolean` | When set, every distinct event name in `listen-for` and every lifecycle in `listen-for-lifecycle` are only handled once. Subsequent occurrences are silently dropped. |
| `selector-filter` | `string` | CSS selector used to filter events by `event.target`. Only events whose target matches will be handled. |
| `keycode-filter` | `tokenlist` | Space-separated list of keyboard keys (case-insensitive) that `KeyboardEvent`s must match to be handled. Compared against `event.key.toLowerCase()`. Empty or unset disables the filter. |
| `pathname-filter` | `tokenlist` | Space-separated list of `location.pathname` values that must include the current URL for to be handled. Empty or unset disables the filter — useful for route-aware behaviors without adding extra route components. |
| `prevent-default` | `boolean` | Calls `preventDefault()` on every matched event. Lifecycle events ignore this flag. |
| `stop-propagation` | `boolean` | Calls `stopPropagation()` on every matched event. Lifecycle events ignore this flag. |
| `vibrate-ms` | `number` | If set, calls `navigator.vibrate(vibrateMs)` whenever the element handles a matched event. A value of `0` (e.g. `vibrate-ms=""`) is treated as the default 20ms pulse. |
| `delay-ms` | `number` | Delays handling of matched events by this many milliseconds. |
| `is-debounced` | `boolean` | When set together with `delay-ms`, coalesces a burst of events into a single trailing call after the delay elapses with no further events. Equivalent to a standard debounce. |
