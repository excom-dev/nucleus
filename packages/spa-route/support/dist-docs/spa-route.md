# `<spa-route>`

**Tag:** `<spa-route>`

## Installation

`@excom-dev/spa-route` v1.0.4

```bash
pnpm add @excom-dev/spa-route
```

```bash
npm install @excom-dev/spa-route
```

```bash
yarn add @excom-dev/spa-route
```

### Import

```ts
import "@excom-dev/spa-route";
```

```css
@import "@excom-dev/spa-route/spa-route.css";
```

## API

### Options

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `no-transition` | `boolean` | When set, opts this route out of the parent `<spa-manager>`'s View Transition. The route still renders/unrenders normally; it just does so without the cross-fade animation. |  |
| `scroll-behavior` | `string` | `ScrollBehavior` value (`auto`, `instant`, `smooth`) used when restoring forward-navigation scroll position. Defaults to `instant`. Ignored on `back` navigations (those snap immediately unless `reset-back-scroll` is set). |  |
| `reset-back-scroll` | `boolean` | When set, `back` navigations onto this route do not restore the previously recorded scroll position; the route is left scrolled to wherever the user already was. |  |
| `preserve-forward-scroll` | `boolean` | When set, forward navigations (`push`, `replace`, `forward`) do not adjust scroll position on activation, leaving the page scrolled to wherever it was before the route became active. |  |
| `is-fallback` | `boolean` | Marks this route as a fallback: it will only activate if it matches *and* no earlier-in-DOM sibling `<spa-route>` is already active. Use for catch-all 404 routes alongside a permissive `route-regex` like `.*`. |  |
| `template-ref` | `string` | Selector or URL used to resolve the source `<template>`. Defaults to `":scope > template"`, which picks up the first direct `<template>` child. Accepts any value supported by `resolveTemplateContent`: in-document CSS selectors, remote URLs (fetched on demand), etc. Changing it mid-flight aborts the previous request and reloads. | `@excom-dev/renderable-element` |
| `bypass-cache` | `boolean` | When set, the underlying template fetch skips the in-memory response cache and forces a fresh network round-trip. Only meaningful for `template-ref` values that resolve to a URL. | `@excom-dev/renderable-element` |
| `pre-fetch` | `string` | Controls when the template is fetched, independently of when it is rendered. One of `lazy` (default — fetch on first activation), `eager` (fetch immediately on attribute set; `pre-fetch=""` is an alias), or `idle` (fetch via `requestIdleCallback`, falling back to a short timeout). | `@excom-dev/renderable-element` |
| `persist-content` | `boolean` | When set, the resolved template node is reused instead of cloned on each render, so any state (form values, scroll position, subtree mutations) survives across unrender / render cycles. Without it, every render imports a fresh copy and the previous subtree is discarded. | `@excom-dev/renderable-element` |
| `host-ref` | `string` | Configures where rendered children land. - unset (default): renders into the element's light DOM (the element itself is the host). - `"shadow"`: attaches an open shadow root on first render and places content there. - `"iframe"`: appends an `<iframe>` child and renders into its `body`, isolating styles, scripts, and the document context from the host page. - any other value: treated as a CSS selector and resolved with `selectOne()` against this element's scope; rendered into the selected element. | `@excom-dev/renderable-element` |
| `rendered-on` | `string` | Name of an event whose dispatch signals that downstream consumers are done reacting to the render (e.g. a parent has finished its view transition). The promise returned from the `render` event's `detail()` thunk only resolves once an event of this name fires on the element. While waiting, `delaying-paint` is set so CSS can hide the element until the paint is committed. | `@excom-dev/renderable-element` |
| `is-active` | `boolean` | Master switch for the render lifecycle. Setting it loads the template (if not already loaded) and renders it into the host; unsetting it unrenders. Subclasses typically toggle this in response to their own conditions (e.g. visibility, route match). | `@excom-dev/renderable-element` |
| `route-href` | `string` | URL pattern to match against the current route. Supports named placeholders (e.g. `/users/:id`) and wildcards. Either this or `route-regex` must be set for the element to react to navigation. | `@excom-dev/routable-element` |
| `route-regex` | `string` | Regular expression string to match against the current URL, as an alternative to `route-href` when you need more flexibility. | `@excom-dev/routable-element` |
| `match-nested` | `boolean` | Also match when the current URL is a nested path of `route-href` (e.g. `/users` matches `/users/42`). | `@excom-dev/routable-element` |

### Expected Children

| Relationship | Selector | Required | Description |
| --- | --- | --- | --- |
| `template` | child | yes | The screen's content. Cloned (or reused, with `persist-content`) into the route on activation. |

### State (read-only)

| Name | Type | Description | Inherited from |
| --- | --- | --- | --- |
| `was-active` | `boolean` | `true` immediately after the route was last active, while a navigation away is still in flight. Useful for animating outgoing routes (e.g. `spa-route[was-active] { … }`). |  |
| `is-loading` | `boolean` | `true` while the template fetch is in flight. | `@excom-dev/renderable-element` |
| `did-load` | `boolean` | `true` once the template has been successfully resolved at least once. Cleared if `template-ref` changes or the template is fully unrendered (without `persist-content`). | `@excom-dev/renderable-element` |
| `is-error` | `boolean` | `true` if the most recent template fetch rejected (excluding `AbortError`). The `error` event fires alongside this. | `@excom-dev/renderable-element` |
| `delaying-paint` | `boolean` | `true` between the `render` event firing and the matching `renderedOn` event resolving. Useful with CSS to hide the element until a coordinated paint is ready (e.g. `:host([delaying-paint]) { display: none; }`). | `@excom-dev/renderable-element` |

### Fires

| Name | Description | Inherited from |
| --- | --- | --- |
| `{tag}-render` | Cancelable. Dispatched when the element becomes active and is about to place template content into the host. `event.detail` is a thunk that performs the load (if not already loaded) and renders the children, returning a Promise that resolves once the corresponding `renderedOn` event fires (or immediately if `renderedOn` is unset). `preventDefault()` to defer rendering and call `event.detail()` later. | `@excom-dev/renderable-element` |
| `{tag}-unrender` | Cancelable. Dispatched when the element becomes inactive. `event.detail` is a thunk that removes the rendered children. `preventDefault()` to defer the removal. | `@excom-dev/renderable-element` |
| `{tag}-did-render` | Dispatched after the template content has actually been placed into the host. | `@excom-dev/renderable-element` |
| `{tag}-did-unrender` | Dispatched after rendered children have been removed from the host. | `@excom-dev/renderable-element` |
| `{tag}-error` | Dispatched when the template promise rejects with anything other than an `AbortError`. | `@excom-dev/renderable-element` |

## Guide

`@excom-dev/spa-route` is the SPA primitive for excom's component model.
It ships three elements that work together:

- **`<spa-manager>`** — coordinates a group of routes. Batches their
  render / unrender into a single `document.startViewTransition()` per
  navigation, re-emits navigation lifecycle events, and (optionally)
  handles touch edge-swipe back / forward.
- **`<spa-route>`** — one screen. Activates and renders its
  `<template>` whenever the current URL matches `route-href`, then
  unrenders on the way out.
- **`<spa-a>`** — a routing-aware link. Uses `uikitRouter` for
  navigation instead of the browser's default, and reflects whether
  its `route-href` is the active URL so you can style it.

> The live demos below use `route-href` paths under `/__demo/...` so
> they don't collide with the docs site's own routes. Clicking a link
> still updates the URL — use your browser's back button to return to
> this page.

## A minimal SPA

<live-demo src="spa-route/minimal"></live-demo>

The CSS rule that styles the active link is the standard pattern:

```css
spa-a[is-active] {
  font-weight: bold;
  pointer-events: none;
}
```

## Active and outgoing styling

Both `<spa-a>` and `<spa-route>` expose `is-active` and `was-active`
attributes. `was-active` is set briefly during a navigation away,
which is enough to drive an exit animation:

```css
spa-route { transition: opacity 0.2s; }
spa-route:not([is-active]):not([was-active]) { opacity: 0; }
spa-route[was-active] { opacity: 0; }
```

For richer transitions, prefer the View Transition API — see below.

## Nested and fallback routes

Use `match-nested` to keep a layout mounted under its child routes,
and `is-fallback` for a 404 catch-all that only activates when no
preceding sibling matched. Click "Missing page" in the demo to see
the fallback fire.

<live-demo src="spa-route/nested-fallback"></live-demo>

## Programmatic navigation

`<spa-a>` covers most cases declaratively. Use `route-action="back"` /
`"forward"` to walk history, and `route-action="replace"` to swap the
current entry instead of pushing a new one.

<live-demo src="spa-route/programmatic-nav"></live-demo>

For navigation from JavaScript, use `uikitRouter` directly:

```ts
import { uikitRouter } from "@excom-dev/uikit-router";

uikitRouter.pushState({ url: "/users/42", title: "User 42" });
```

## View Transitions

`<spa-manager>` automatically wraps every navigation in
`document.startViewTransition()` (where supported and not opted out).
Style the transition with the standard `::view-transition-*`
pseudo-elements; CSS-side `view-transition-name` declarations on
shared elements drive cross-route morphs.

```css
::view-transition-old(root),
::view-transition-new(root) {
  animation-duration: 0.25s;
}

/* opt a single navigation type out */
::view-transition-group(root):active-view-transition-type(route-back) {
  animation: none;
}
```

Per-link transition types can be set via `transition-types` on the
link, and a route can opt out entirely with `no-transition`.

## Touch edge-swipe navigation

```html
<spa-manager overscroll-behavior-x="navigate"></spa-manager>
```

On touch devices, horizontal drags from within `overscroll-x-threshold`
pixels of the left or right edge trigger `router.back()` /
`router.forward()`. Use `overscroll-behavior-x="none"` to suppress the
browser's default overscroll without navigating.

## Scroll restoration

Forward navigations restore the recorded scroll position with
`scroll-behavior` (default `instant`); back navigations snap
immediately. Override on a per-route basis:

```html
<!-- never adjust scroll on entry -->
<spa-route route-href="/keep-position" preserve-forward-scroll>
  <template>...</template>
</spa-route>

<!-- ignore the saved back-scroll position -->
<spa-route route-href="/users/:id" reset-back-scroll>
  <template>...</template>
</spa-route>
```

## Loading remote screens

Each `<spa-route>` inherits `template-ref` from
`@excom-dev/renderable-element`, so a screen can be a remote HTML
fragment — useful for code-splitting screens by URL.

```html
<spa-route
  route-href="/big-screen"
  template-ref="/screens/big-screen.html"
  pre-fetch="idle"
></spa-route>
```

## Demo sources

### minimal

```html
<style>
  .spa-demo {
    border: 1px solid var(--border, #444);
    padding: 12px;
    border-radius: 4px;
  }
  .spa-demo nav {
    display: flex;
    gap: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid currentColor;
    margin-bottom: 12px;
  }
  .spa-demo spa-a {
    cursor: pointer;
    color: inherit;
    text-decoration: underline;
  }
  .spa-demo spa-a[is-active] {
    font-weight: bold;
    pointer-events: none;
    text-decoration: none;
  }
  .spa-demo spa-route {
    display: block;
    min-height: 80px;
  }
</style>

<div class="spa-demo">
  <spa-manager>
    <nav>
      <spa-a route-href="/__demo/sparoute/home">Home</spa-a>
      <spa-a route-href="/__demo/sparoute/users">Users</spa-a>
      <spa-a route-href="/__demo/sparoute/about">About</spa-a>
    </nav>

    <spa-route route-href="/__demo/sparoute/home">
      <template>
        <h3>Welcome</h3>
        <p>This route is mounted because the URL matched <code>/__demo/sparoute/home</code>.</p>
      </template>
    </spa-route>

    <spa-route route-href="/__demo/sparoute/users">
      <template>
        <h3>Users</h3>
        <ul><li>Ada</li><li>Linus</li><li>Grace</li></ul>
      </template>
    </spa-route>

    <spa-route route-href="/__demo/sparoute/about">
      <template>
        <h3>About</h3>
        <p>A 3-route SPA in zero lines of JavaScript.</p>
      </template>
    </spa-route>
  </spa-manager>
</div>
```

### nested-fallback

```html
<style>
  .spa-nested-demo {
    border: 1px solid var(--border, #444);
    padding: 12px;
    border-radius: 4px;
  }
  .spa-nested-demo nav { display: flex; gap: 12px; margin-bottom: 8px; }
  .spa-nested-demo spa-a {
    cursor: pointer;
    color: inherit;
    text-decoration: underline;
  }
  .spa-nested-demo spa-a[is-active] {
    font-weight: bold;
    pointer-events: none;
    text-decoration: none;
  }
  .spa-nested-demo spa-route { display: block; }
  .spa-nested-demo .layout {
    border: 1px dashed currentColor;
    padding: 10px;
    margin-top: 8px;
  }
</style>

<div class="spa-nested-demo">
  <spa-manager>
    <nav>
      <spa-a route-href="/__demo/nested/users">Users list</spa-a>
      <spa-a route-href="/__demo/nested/users/42">User 42</spa-a>
      <spa-a route-href="/__demo/nested/missing">Missing page</spa-a>
    </nav>

    <spa-route route-href="/__demo/nested/users" match-nested>
      <template>
        <div class="layout">
          <h3>Users layout (always mounted under <code>/__demo/nested/users</code>)</h3>
          <spa-manager>
            <spa-route route-href="/__demo/nested/users">
              <template><p>List of users.</p></template>
            </spa-route>
            <spa-route route-href="/__demo/nested/users/:id">
              <template><p>Detail for a single user.</p></template>
            </spa-route>
          </spa-manager>
        </div>
      </template>
    </spa-route>

    <spa-route route-regex=".*" is-fallback>
      <template>
        <div class="layout">
          <h3>404</h3>
          <p>Catch-all route — only activates when no preceding sibling matched.</p>
        </div>
      </template>
    </spa-route>
  </spa-manager>
</div>
```

### programmatic-nav

```html
<style>
  .spa-prog-demo {
    border: 1px solid var(--border, #444);
    padding: 12px;
    border-radius: 4px;
  }
  .spa-prog-demo .controls {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
  }
  .spa-prog-demo spa-a {
    cursor: pointer;
    color: inherit;
    border: 1px solid currentColor;
    padding: 4px 8px;
    border-radius: 4px;
    text-decoration: none;
  }
  .spa-prog-demo spa-a[is-active] {
    font-weight: bold;
  }
  .spa-prog-demo spa-route { display: block; min-height: 60px; }
</style>

<div class="spa-prog-demo">
  <spa-manager>
    <div class="controls">
      <spa-a route-action="back">‹ Back</spa-a>
      <spa-a route-action="forward">Forward ›</spa-a>
    </div>

    <div class="controls">
      <spa-a route-href="/__demo/prog/one">Push /one</spa-a>
      <spa-a route-href="/__demo/prog/two">Push /two</spa-a>
      <spa-a route-href="/__demo/prog/login" route-action="replace">
        Replace with /login
      </spa-a>
    </div>

    <spa-route route-href="/__demo/prog/one">
      <template><p>You're on <code>/__demo/prog/one</code>.</p></template>
    </spa-route>
    <spa-route route-href="/__demo/prog/two">
      <template><p>You're on <code>/__demo/prog/two</code>.</p></template>
    </spa-route>
    <spa-route route-href="/__demo/prog/login">
      <template><p>You're on <code>/__demo/prog/login</code> — this entry replaced the previous one in history.</p></template>
    </spa-route>
  </spa-manager>
</div>
```

### spa-route

```html
<main>
    <style>
        html {
            background: black;
            color: white;
            font-size: 20px;
        }

        .page-links spa-a,
        .page-links-demos spa-a {
            display: block;

            &[is-active] {
                cursor: default;
                pointer-events: none;
                color: #aaa;
                text-decoration: none;
            }
        }

        spa-route>* {
            padding: 50px;
            background: #111;
            margin-top: 20px;
            border: 1px solid #444;
        }
    </style>
    <quark-sheet default-module="/demo.js">
        .page-links-demos {
        content: iterate(getFileNames());
        spa-a {
        route-href: "/" + item;
        content: item;
        }
        }
        #dynamic-demos {
        content: iterate(getFileEntries());
        spa-route {
        route-href: "/" + item[0];
        > template {
        content: dangerousHtml(item[1]);
        }
        }
        }
    </quark-sheet>
    Pages:
    <div class="page-links">
        <spa-a route-href="/event-test">Event test</spa-a>
        <spa-a route-href="/custom-event-test">Custom Event Test</spa-a>
        <spa-a route-href="/return-values-test">Return values Test</spa-a>
        <spa-a route-href="/route-test/123">Route Test</spa-a>
    </div>
    Demos:
    <div class="page-links-demos">
        <template>
            <spa-a></spa-a>
        </template>
    </div>
    <spa-manager>
        <spa-route route-href="/event-test">
            <template>
                Event test:
                <form id="a" onsubmit="console.log('a'); event.preventDefault()">
                    <form id="b" onsubmit="console.log('b'); event.preventDefault()">
                        <span
                            onclick="event.target.dispatchEvent(new SubmitEvent('submit', {bubbles: true}))">Test</span>
                    </form>
                </form>
            </template>
        </spa-route>
        <spa-route route-href="/custom-event-test">
            <template>
                Custom Event test:
                <custom-el></custom-el>
                <event-handler target-ref="spa-route:has(:scope) custom-el" fire-event="custom-el-event">Emission
                    test</event-handler>

                <script type="application/javascript">
                    window.Nucleus({
                        tag: 'custom-el',
                    }).onEventDefault("custom-el-event", (_, event) => {
                        console.log('Default handler ran', event.defaultPrevented);
                    }).define();
                    document.querySelector('custom-el').addEventListener('custom-el-event', (event) => {
                        event.preventDefault();
                        console.log('Default prevented');
                    });
                </script>
            </template>
        </spa-route>
        <spa-route route-href="/return-values-test">
            <template>
                Effector return value test:
                <custom-el2></custom-el2>
                <script type="application/javascript">
                    (() => {
                        const el2 = document.querySelector('custom-el2')
                        el2.addEventListener('custom-el2-connected', () => {
                            console.log("none", el2.shouldReturnNone());
                            console.log("one", el2.shouldReturnOne());
                            console.log("many", el2.shouldReturnMany());
                        });
                        window.Nucleus({
                            tag: 'custom-el2',
                        }).defineEffectors(({
                            shouldReturnNone: () => ({}),
                            shouldReturnOne: () => ({
                                returns: "foo"
                            }),
                            shouldReturnMany: () => [({
                                returns: "foo"
                            }), ({
                                returns: "baz"
                            })]
                        })).onConnected(() => ({ emit: ["custom-el2-connected"] })).define();
                    })()
                </script>
            </template>
        </spa-route>
        <spa-route route-href="/route-test/:id">
            <template>Should show this route, and one below</template>
        </spa-route>
        <spa-route route-href="/route-test" match-nested>
            <template>Also visible</template>
        </spa-route>
        <div id="dynamic-demos">
            <template>
                <spa-route>
                    <template></template>
                </spa-route>
            </template>
        </div>
    </spa-manager>
</main>
```
