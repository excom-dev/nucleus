# nucleus-uikit

Batteries-included Nucleus stack — one import for elements, providers, Quark, and Valence.

## Features

- **One JS import** Registers the kit's custom elements
- **One CSS import** Valence theme + shared element styles (`basic.css`)
- **App-ready** Routing, sheets, forms, drawers, providers, and more
- **Pick-and-choose** Prefer individual packages when you want a slim install

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

```js
import "@excom-dev/nucleus-uikit";
```

```css
@import "@excom-dev/nucleus-uikit/basic.css";
```

That loads Valence (`basic` theme) plus element CSS and registers the packages
below. For a single element or a tree-shaken app, install that package alone —
each package README documents its own API.

### What's included

**Core**

- [`nucleus`](/packages/nucleus) — custom element factory
- [`quark`](/packages/quark) / [`quark-sheet`](/packages/quark-sheet) — DOM
  orchestration
- [`valence`](/packages/valence) — semantic CSS (via `basic.css`)

**Layout / chrome**

- [`action-sheet`](/packages/action-sheet)
- [`content-carousel`](/packages/content-carousel)
- [`content-drawer`](/packages/content-drawer)
- [`content-tabs`](/packages/content-tabs)
- [`dialog-anchor`](/packages/dialog-anchor)
- [`data-table`](/packages/data-table)

**Content / routing**

- [`include-content`](/packages/include-content)
- [`spa-route`](/packages/spa-route)
- [`scroll-into-view`](/packages/scroll-into-view)

**Forms / auth**

- [`super-form`](/packages/super-form)
- [`super-input`](/packages/super-input)
- [`web-authn`](/packages/web-authn)

**Providers**

- [`provider-fetch`](/packages/provider-fetch)
- [`provider-geolocation`](/packages/provider-geolocation)
- [`provider-localstorage`](/packages/provider-localstorage)
- [`provider-orientation`](/packages/provider-orientation)

**Platform**

- [`detect-browser`](/packages/detect-browser)
- [`detect-features`](/packages/detect-features)
- [`dom-observer`](/packages/dom-observer)
- [`event-handler`](/packages/event-handler)
- [`network-status`](/packages/network-status)
- [`service-worker`](/packages/service-worker)

### Not in the kit

Install separately when needed: `mapbox-view`, `super-img`, element bases
(`abortable-element`, `fetchable-element`, …), and editor tooling such as
[`nucleus-quark-highlighter`](/packages/nucleus-quark-highlighter).
