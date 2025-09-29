# Network Status Component

A Nucleus web component for detecting and displaying network connectivity status in web applications.

## Features

- **Real-time Detection**: Monitors `navigator.onLine` and network events
- **Connection API**: Uses Connection API when available for detailed network info
- **Connectivity Testing**: Can perform actual network requests to verify connectivity
- **Auto-testing**: Optional periodic connectivity testing
- **Customizable Display**: Flexible styling and content options
- **Events**: Emits detailed events for network status changes
- **Responsive**: Adapts to different screen sizes

## Basic Usage

```html
<!-- Simple network indicator -->
<network-status show-indicator show-text></network-status>

<!-- Auto-testing with custom interval -->
<network-status show-indicator auto-test test-interval="30000"></network-status>

<!-- Custom test URL -->
<network-status test-url="/api/health" show-text></network-status>
```

## Attributes

### Display Options
- `show-indicator` - Show network status icon (📶/📵)
- `show-text` - Show text status ("Online"/"Offline"/"Testing...")

### Testing Options
- `auto-test` - Enable automatic connectivity testing
- `test-interval` - Auto-test interval in milliseconds (default: 30000)
- `test-url` - URL to test connectivity against (default: '/favicon.ico')

### State Attributes (Read-only)
- `is-online` - Browser reports online status
- `is-connected` - Last connectivity test result
- `is-testing` - Currently testing connectivity

## Properties

### Configuration
- `testUrl: string` - URL for connectivity testing
- `testInterval: number` - Auto-test interval in ms
- `autoTest: boolean` - Enable/disable auto-testing
- `showIndicator: boolean` - Show/hide status icon
- `showText: boolean` - Show/hide status text

### State
- `isOnline: boolean` - Browser online status
- `isConnected: boolean` - Actual connectivity status
- `isTesting: boolean` - Currently testing flag

### Connection Info (when available)
- `connectionType: string` - Connection type (wifi, cellular, etc.)
- `effectiveType: string` - Effective connection type (4g, 3g, etc.)
- `downlink: number` - Download speed estimate
- `rtt: number` - Round-trip time estimate

### Timestamps
- `lastOnline: number` - Timestamp when last went online
- `lastOffline: number` - Timestamp when last went offline
- `lastTested: number` - Timestamp of last connectivity test

## Methods

### `testConnectivity(): Promise<void>`
Manually test network connectivity.

```javascript
const networkStatus = document.querySelector('network-status');
await networkStatus.testConnectivity();
console.log('Connected:', networkStatus.isConnected);
```

## Events

### `network-status-online`
Fired when the network comes online.
```javascript
networkStatus.addEventListener('network-status-online', (event) => {
  console.log('Online at:', new Date(event.detail.timestamp));
});
```

### `network-status-offline`
Fired when the network goes offline.
```javascript
networkStatus.addEventListener('network-status-offline', (event) => {
  console.log('Offline at:', new Date(event.detail.timestamp));
});
```

### `network-status-changed`
Fired when connection details change (requires Connection API support).
```javascript
networkStatus.addEventListener('network-status-changed', (event) => {
  console.log('Connection changed:', event.detail);
  // { connectionType, effectiveType, downlink, rtt }
});
```

### `network-status-tested`
Fired when a connectivity test completes.
```javascript
networkStatus.addEventListener('network-status-tested', (event) => {
  const { isConnected, timestamp, testUrl, error } = event.detail;
  console.log(`Test ${isConnected ? 'passed' : 'failed'} for ${testUrl}`);
});
```

## Styling

The component uses CSS layers and can be styled with standard CSS:

```css
/* Default styling is included, but can be customized */
network-status {
  /* Online state */
  &[is-online] {
    background: rgba(76, 175, 80, 0.15);
    color: #4caf50;
  }

  /* Offline state */
  &:not([is-online]) {
    background: rgba(244, 67, 54, 0.15);
    color: #f44336;
  }

  /* Testing state */
  &[is-testing] {
    background: rgba(255, 152, 0, 0.15);
    color: #ff9800;
  }
}

/* Disable default styling */
network-status.unstyled {
  /* Your custom styles */
}
```

## Advanced Usage

### Integration with App State
```javascript
const networkStatus = document.querySelector('network-status');

networkStatus.addEventListener('network-status-offline', () => {
  // Enable offline mode
  showOfflineMessage();
  enableOfflineCache();
});

networkStatus.addEventListener('network-status-online', () => {
  // Resume online functionality
  hideOfflineMessage();
  syncPendingData();
});
```

### Custom Content
```html
<network-status>
  <!-- Custom content inside the component -->
  <span class="custom-indicator">🌐</span>
  <span class="custom-text">Connection Status</span>
</network-status>
```

### Responsive Design
```css
@media (max-width: 480px) {
  network-status:not([show-text]) .status-text {
    display: none;
  }
}
```

## Browser Support

| Feature | Chrome | Safari | Firefox | Edge |
|---------|--------|--------|---------|------|
| Basic online/offline | ✅ | ✅ | ✅ | ✅ |
| Connection API | ✅ | ❌ | ❌ | ✅ |
| Connectivity testing | ✅ | ✅ | ✅ | ✅ |

The component gracefully degrades on browsers without Connection API support.

## Examples

### Simple Status Indicator
```html
<header>
  <h1>My App</h1>
  <network-status show-indicator show-text></network-status>
</header>
```

### Advanced Monitoring
```html
<network-status 
  auto-test 
  test-interval="15000" 
  test-url="/api/ping"
  show-indicator
  show-text>
</network-status>

<script>
const monitor = document.querySelector('network-status');

monitor.addEventListener('network-status-tested', (event) => {
  if (!event.detail.isConnected) {
    console.warn('API unreachable');
    showAPIOfflineWarning();
  }
});
</script>
```

### Custom Styling
```html
<style>
.my-network-status {
  position: fixed;
  top: 10px;
  right: 10px;
  z-index: 1000;
  font-family: monospace;
}

.my-network-status[is-online] {
  color: green;
}

.my-network-status:not([is-online]) {
  color: red;
  animation: blink 1s infinite;
}

@keyframes blink {
  50% { opacity: 0.5; }
}
</style>

<network-status class="my-network-status" show-text></network-status>
```

This component provides a robust foundation for network status monitoring in modern web applications with excellent browser compatibility and extensive customization options.