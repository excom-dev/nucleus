# `<network-status>`

**Tag:** `<network-status>`

## Installation

`@excom-dev/network-status` v1.0.5

```bash
pnpm add @excom-dev/network-status
```

```bash
npm install @excom-dev/network-status
```

```bash
yarn add @excom-dev/network-status
```

### Import

```ts
import "@excom-dev/network-status";
```

## Guide

# network-status Element
A Nucleus element for detecting and monitoring network connectivity status in web applications.

## Features
- **Real-time Detection**: Monitors `navigator.onLine` and network events
- **Connection API**: Uses Connection API when available for detailed network info
- **Events**: Emits detailed events for network status changes
- **Data Provision**: Provides all available network data in `.data` property
- **Browser Compatibility**: Graceful degradation on browsers without Connection API support

## Usage
```html
<network-status></network-status>
```

## Attributes
- `is-online`: `boolean` - Browser online status from `navigator.onLine`
- `connection-type`: `string` Connection type (wifi, cellular, etc.) from Connection API
- `effective-type`: `string` - Effective connection type (4g, 3g, etc.) from Connection API

## Properties
- `data: NetworkStatusProvision` - Complete network status information including:
  - `isOnline: boolean` - Current online status
  - `connectionType: string | null` - Connection type
  - `effectiveType: string | null` - Effective connection type
  - `downlink: number | null` - Download speed estimate
  - `rtt: number | null` - Round-trip time estimate
  - `lastOnline: number | null` - Timestamp when last went online
  - `lastOffline: number | null` - Timestamp when last went offline

## Events

### `network-status-online`
Fired when the network comes online.
```javascript
networkStatus.addEventListener("network-status-online", (event) => {
  console.log("Went Online:", event.detail);
  // { isOnline, connectionType, effectiveType, downlink, rtt, lastOnline, lastOffline }
});
```

### `network-status-offline`
Fired when the network goes offline.
```javascript
networkStatus.addEventListener("network-status-offline", (event) => {
  console.log("Went Offline:", event.detail);
  // { isOnline, connectionType, effectiveType, downlink, rtt, lastOnline, lastOffline }
});
```

### `network-status-change`
Fired when connection details change (requires Connection API support).
```javascript
networkStatus.addEventListener("network-status-change", (event) => {
  console.log("Connection changed:", event.detail);
  // { isOnline, connectionType, effectiveType, downlink, rtt, lastOnline, lastOffline }
});
```

## Example Usages:
`network-status` is an unopinionated element. You can use it in whatever way best suits your app.

### Styling
If you wish to style it, for instance, your CSS could look like this:
```css
/* Basic styling example */
network-status {
  display: inline-block;
  padding: 8px 12px;
  border-radius: 4px;
  font-family: system-ui, sans-serif;
  font-size: 14px;
}
/* Not upgraded yet */
network-status:not([is-mounted])::before {
  content: "Loading...";
}
/* Is online */
network-status[is-online] {
  background: rgba(76, 175, 80, 0.15);
  color: #4caf50;
  &::before {
    content: "📶 ";
  }
}
/* Is offline */
network-status[is-mounted]:not([is-online]) {
  background: rgba(244, 67, 54, 0.15);
  color: #f44336;
  &::before {
    content: "📵 ";
  }
}
/* Only lazy load a specific element when online */
network-status:not([is-online]) include-content#my-lazy-loaded-content {
  display: none;
}
```

### Quark
If you wanted to render its properties with Quark, it might look like this:
```scss
network-status {
  $networkData: data(&);
  span[bind-network-eff-type] {
    content: $networkData.effectiveType;
  }
}
```

## Browser Support
| Feature              | Chrome | Safari | Firefox | Edge |
| -------------------- | ------ | ------ | ------- | ---- |
| Basic online/offline | ✅     | ✅     | ✅      | ✅   |
| Connection API       | ✅     | ❌     | ❌      | ✅   |
The element gracefully degrades on browsers without Connection API support.

## Demo sources

### demo

```html
<main>
    <h1>network-status demo</h1>
    <network-status></network-status>
    <present-element target-ref="network-status" show-properties="data"></present-element>
</main>
```
