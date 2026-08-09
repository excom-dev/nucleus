# fetchable-element

Composition base that owns the `fetch()` lifecycle for Nucleus elements —
build the request from attributes, a `<form>`, or a custom override, then
track loading / success / error state automatically.

## Features

- **Attribute-driven requests** URL, method, headers, redirect, and
  credentials all configurable declaratively
- **Form-aware** Point `form-ref` at a `<form>` to source action, method,
  enctype, and field values
- **Merged payloads** Attributes, form, and custom args deep-merge
  (lowest → highest priority)
- **Lifecycle state** `is-loading` / `is-success` / `is-error` / `data`
  managed for you
- **Cancel-safe** Superseded or disconnected requests are aborted via
  `AbortableElement`

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Compose `FetchableElement`, then call `doFetch(url, requestInit)` —
usually built via `getFetchArgs(customFetchArgs?)` — whenever the
subclass decides a request should run. Concrete consumers include
`<provider-fetch>` (fetch on attribute change), `<super-form>` (fetch on
submit), and `<web-authn>` (WebAuthn ceremonies that still round-trip to
a server).

```ts
import { Nucleus } from "@excom-dev/nucleus";
import { FetchableElement } from "@excom-dev/fetchable-element";

export const RefreshOnClick = Nucleus.compose([
  FetchableElement,
  Nucleus({ tag: "refresh-on-click" }),
])
  .onEvent("click", ({ getFetchArgs }) => ({
    doFetch: getFetchArgs(),
  }));

RefreshOnClick.define();
```

```html
<refresh-on-click api-url="/api/status"></refresh-on-click>
```

Every prop, state field, and event documented below is inherited
verbatim by any element that composes `FetchableElement` — it flattens
directly into that element's own generated docs, so `<provider-fetch>`
and friends don't redeclare it.

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

There are no demos for this package — see
[provider-fetch](/packages/provider-fetch) for `FetchableElement` in
action against a real endpoint.
