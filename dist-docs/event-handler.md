# `<event-handler>`

**Tag:** `<event-handler>`

## Installation

`@excom-dev/event-handler` v1.0.7

```bash
pnpm add @excom-dev/event-handler
```

```bash
npm install @excom-dev/event-handler
```

```bash
yarn add @excom-dev/event-handler
```

### Import

```ts
import "@excom-dev/event-handler";
```

```css
@import "@excom-dev/event-handler/event-handler.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `target-ref` | `string` | CSS selector resolved globally. When set, dispatched events fire on (and attribute mutations apply to) the target element. When unset, events fire on itself. Can use :scope in this selector to relatively target elements. (e.g. `:scope ~ form`) |  |
| `fire-event` | `tokenlist` | Space-separated list of event names to dispatch when a matched input event fires. Each name produces a separate `CustomEvent` with the same merged `detail`. Ignored when `mutate-target` is set. |  |
| `not-bubbles` | `boolean` | Dispatches outgoing events with `bubbles: false`. By default outgoing events bubble. |  |
| `not-cancelable` | `boolean` | Dispatches outgoing events with `cancelable: false`. By default outgoing events are cancelable. |  |
| `not-composed` | `boolean` | Dispatches outgoing events with `composed: false`. By default outgoing events cross shadow DOM boundaries. |  |
| `form-ref` | `string` | CSS selector for a `<form>` whose serialized fields are merged into the dispatched event's `detail` (or applied to the target as attributes when `mutate-target` is set). |  |
| `mutate-target` | `boolean` | Switches the element's behavior from "dispatch an event on the target" to "set attributes on the target". The attributes are sourced from `attr-*` attributes on this element plus any referenced form's serialized fields. |  |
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
