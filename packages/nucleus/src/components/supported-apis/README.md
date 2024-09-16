```html
<supported-apis
    full-support="geolocation clipboard authentication"
    partial-support="pushnotifications serviceworker"
    no-support="bluetooth"
    granted-permissions="geolocation clipboard">
</supported-apis>
<main>
    Rest of app
</main>
```


```css
supported-apis:not([full-support*="geolocation"]) + .message {
    content: "Geolocation not supported!";
}

```