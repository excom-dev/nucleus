# detect-permission

Know whether the camera, microphone, location or notifications are allowed before you ask, and let the page adapt in CSS or Quark.

<include-content data-demo="simple"></include-content>

## Features

- **Live** Follows the browser, even when the user changes a permission in site settings
- **Any permission** Camera, microphone, geolocation, notifications, clipboard…
- **Style by state** Show an "enable notifications" prompt or hide a blocked button, from CSS / Quark
- **Quiet** Only reads the permission: it never prompts the user
- **Reactive** An event on every change, the state as data for Quark

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

One element per permission: name it with `permission-name`.

```html
<detect-permission permission-name="geolocation"></detect-permission>
```

Then select on its state from CSS:

```css
body:has(detect-permission[permission-name="notifications"]:not([is-granted])) .notify-badge {
  display: none;
}
```

Or from Quark:

```quark
detect-permission[permission-name="camera"][permission-state="denied"] ~ button {
  disabled: "";
}
```

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>
