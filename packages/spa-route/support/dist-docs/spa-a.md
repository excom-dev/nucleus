# `<spa-a>`

> SPA (Single Page Application) link that navigates without a page reload.

**Tag:** `<spa-a>`

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `route-action` | `string` | How to navigate when clicked: `push` (default) adds a history entry, `replace` swaps the current one, `back` / `forward` walk the browser history. |  |
| `document-title` | `string` | Title to apply to `document.title` after navigation. |  |
| `transition-types` | `tokenlist` | Space-separated View Transition types to apply to the navigation (see the CSS View Transitions API). |  |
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
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. | `@excom-dev/routable-element` |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. | `@excom-dev/routable-element` |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). | `@excom-dev/routable-element` |

### State (read-only)

| Name | Type | Description |
| --- | --- | --- |
| `is-active` | `boolean` | `true` while the current URL matches `route-href`. Style active links with `spa-a[is-active] { ... }`. |
| `was-active` | `boolean` | `true` when the previous URL matched `route-href`. Useful for animating outgoing links during navigation. |
