# `<spa-manager>`

**Tag:** `<spa-manager>`

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. | `@excom-dev/routable-element` |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. | `@excom-dev/routable-element` |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). | `@excom-dev/routable-element` |
