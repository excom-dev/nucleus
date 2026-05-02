# `<detect-features>`

**Tag:** `<detect-features>`

## Installation

`@excom-dev/detect-features` v1.0.3

```bash
pnpm add @excom-dev/detect-features
```

```bash
npm install @excom-dev/detect-features
```

```bash
yarn add @excom-dev/detect-features
```

### Import

```ts
import "@excom-dev/detect-features";
```

## Guide

```html
<detect-features
    full-support="geolocation clipboard authentication"
    partial-support="pushnotifications serviceworker"
    no-support="bluetooth"
    granted-permissions="geolocation clipboard">
</detect-features>
<main>
    Rest of app
</main>
```


```css
detect-features:not([full-support*="geolocation"]) + .message {
    content: "Geolocation not supported!";
}

```
