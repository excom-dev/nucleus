import { PORT_NAME, type BridgeMessage } from "../lib/protocol";

/**
 * Relays page publications to connected DevTools Lifecycle panes.
 * Long-lived ports + DevTools pings keep this SW from sleeping mid-session.
 */
export default defineBackground(() => {
  const ports = new Set<Browser.runtime.Port>();

  browser.runtime.onConnect.addListener((port) => {
    if (port.name !== PORT_NAME) return;
    ports.add(port);
    port.onMessage.addListener(() => {
      // DevTools keepalive pings — no-op, connection itself retains the SW.
    });
    port.onDisconnect.addListener(() => {
      ports.delete(port);
    });
  });

  browser.runtime.onMessage.addListener((message: BridgeMessage) => {
    if (message?.source !== "nucleusstack-devtools") return;
    if (message.type !== "publicize") return;
    for (const port of ports) {
      try {
        port.postMessage(message);
      } catch {
        ports.delete(port);
      }
    }
  });
});
