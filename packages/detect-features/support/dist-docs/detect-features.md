# `<detect-features>`

**Tag:** `<detect-features>`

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
