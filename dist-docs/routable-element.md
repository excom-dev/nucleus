# RoutableElement

**Kind:** Nucleus mixin (composition base — not a registered element).

## Installation

`@excom-dev/routable-element` v1.0.3

```bash
pnpm add @excom-dev/routable-element
```

```bash
npm install @excom-dev/routable-element
```

```bash
yarn add @excom-dev/routable-element
```

### Import

```ts
import { /* … */ } from "@excom-dev/routable-element";
```

## API

### Options

| Name | Type | Description |
| --- | --- | --- |
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). |
