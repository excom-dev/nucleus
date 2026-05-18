# `<spa-manager>`

**Tag:** `<spa-manager>`

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `transition-first-render` | `boolean` | When set, the very first activation of the manager (initial page load) is animated with a View Transition. By default the first render is committed synchronously to avoid an animation on cold load. |  |
| `no-transition` | `boolean` | When set, this manager opts out of View Transitions entirely. Equivalent to setting `no-transition` on every child route. |  |
| `render-timeout` | `number` | Maximum time, in milliseconds, to wait for child render promises (e.g. async template fetches) before forcibly resolving the transition. Defaults to `2000`. Set higher if you routinely render routes that fetch large remote templates. |  |
| `overscroll-behavior-x` | `string` | Controls the touch edge-swipe gesture on touch-capable devices. - unset (default): no gesture handling. - `"none"`: prevent default scroll/overscroll behavior on horizontal edge swipes, but do not navigate. - `"navigate"`: same as `none`, plus calls `router.back()` / `router.forward()` when the gesture crosses the threshold. |  |
| `overscroll-x-threshold` | `number` | Pixel distance from each horizontal edge within which a touch start qualifies as an edge swipe. Defaults to `40`. |  |
| `max-states` | `number` | Caps the number of router history states retained in memory (scroll positions, transition types, etc). Forwards to `uikitRouter.MAX_STATES`. Unset uses the router's default. |  |
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. | `@excom-dev/routable-element` |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. | `@excom-dev/routable-element` |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). | `@excom-dev/routable-element` |

### Expected Children

| Relationship | Selector | Required | Description |
| --- | --- | --- | --- |
| `spa-route` | descendant | yes | The routes this manager coordinates. Their render lifecycle is intercepted and batched into a single view transition per navigation. |

### State (read-only)

| Name | Type | Description |
| --- | --- | --- |
| `last-move` | `string` | The last navigation direction observed (`push`, `replace`, `back`, `forward`). Useful for picking transition styles in CSS. |
| `active-url` | `string` | The URL string of the currently active route, mirrored from the router. Updates on every navigation. |
| `is-transitioning` | `boolean` | `true` while a View Transition is in flight for this manager. Cleared once the transition's `finished` promise resolves. |
| `has-rendered` | `boolean` | `true` once the manager has committed at least one render. Used internally to gate `transition-first-render`; also handy for hiding loading shells on initial paint. |

### Fires

| Name | Description |
| --- | --- |
| `spa-manager-will-transition` | Cancelable. Dispatched once per navigation, just before the View Transition is started. `preventDefault()` to suppress the transition for this navigation. |
| `spa-manager-transition` | Dispatched after `document.startViewTransition()` has been called. `event.detail.transition` is the `ViewTransition` returned by the API. |
| `spa-manager-rendered` | Dispatched after the transition (or fallback synchronous render) has finished and routes are settled. |
| `spa-manager-error` | Re-emitted when any child `spa-route` fires a `spa-route-error`. `event.detail` mirrors the source error. |
| `spa-manager-push` | Dispatched on `pushState` navigations. |
| `spa-manager-replace` | Dispatched on `replaceState` navigations. |
| `spa-manager-back` | Dispatched on `back` navigations. |
| `spa-manager-forward` | Dispatched on `forward` navigations. |

### Listens for

| Name | Description |
| --- | --- |
| `spa-route-render` | From child routes. Queues their render callback for the next batched transition. |
| `spa-route-unrender` | From child routes. Queues their unrender callback (sequenced before renders so the outgoing route leaves before the incoming one mounts). |
| `spa-route-error` | From child routes. Falls back to a non-transitioned update and re-emits as `spa-manager-error`. |
