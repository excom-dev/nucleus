# detect-browser

Drop-in tag provides browser, OS, device, and language metadata — target Safari, touch devices, standalone mode, etc. Helpful in creating device-specific UX.

<include-content data-demo="simple"></include-content>

## Features

- **Attribute metadata** Set once on connect for CSS / Quark targeting
- **Standalone / PWA detection** `is-standalone` reflects installed mode
- **Language detection** `language-id` reflects system-selected language
- **Touch & device class** `is-touch` and `device-type` for coarse targeting
- **Full metadata** `.data` exposes user agent, languages, hardware hints

## Installation

<include-content is-active template-ref="/views/install-section.html"></include-content>

## Usage

Drop it anywhere and select on its attributes with plain CSS.

```html
<detect-browser></detect-browser>
```

```css
html:has(detect-browser[browser-name="safari"]) .safari-only {
  display: block;
}
```

### API Reference

<include-content is-active template-ref="/views/api-reference.html"></include-content>

### Examples

#### Touch vs pointer views

To display one view for touch devices and separate view for pointer devices, Quark flips `is-active` on two `<include-content>` hosts from `[is-touch]`. Also included for the sake of the demo are `<include-content>` elements, which will result in a true render (whichever view is not active is also not present in the document).

<include-content data-demo="touch"></include-content>

#### Language

Showing a greeting in your system language (Only Spanish or English for this example). `language-id` mirrors `navigator.language` (lowercased). Spanish prefixes show `Hola`; everything else shows `Hello`. Change the browser language (or override it in DevTools) and reload to flip it.

<include-content data-demo="language"></include-content>

#### Loading platform-specific polyfills

In this demo, when the browser is Safari, polyfills are loaded. Spoof an iOS Safari user agent in DevTools and reload to trigger it. It will also `console.log` the full device info.

<include-content data-demo="safari"></include-content>
