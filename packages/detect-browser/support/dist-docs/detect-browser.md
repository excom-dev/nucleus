# `<detect-browser>`

**Tag:** `<detect-browser>`

## Installation

`@excom-dev/detect-browser` v1.0.3

```bash
pnpm add @excom-dev/detect-browser
```

```bash
npm install @excom-dev/detect-browser
```

```bash
yarn add @excom-dev/detect-browser
```

### Import

```ts
import "@excom-dev/detect-browser";
```

## Guide

Example usage with CSS
```css
html:has(detect-browser[browser-name="safari"][operating-system="ios"]) {
  position: relative;
  &::after {
    content: "iOS Safari";
    position: fixed;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 30px;
    z-index: 1000;
    background-color: red;
    color: white;
  }
  &:has(detect-browser[is-standalone])::after {
    content: "iOS Safari Standalone Mode";
    background-color: blue;
  }
}
```
