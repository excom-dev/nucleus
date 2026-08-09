import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

interface NetworkConnection {
  readonly type?: string;
  readonly effectiveType?: string;
  readonly downlink?: number;
  readonly rtt?: number;
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
}

declare global {
  interface Navigator {
    readonly connection?: NetworkConnection;
    readonly mozConnection?: NetworkConnection;
    readonly webkitConnection?: NetworkConnection;
  }
}

interface NetworkStatusProvision {
  isOnline: boolean;
  connectionType?: string | null;
  effectiveType?: string | null;
  downlink?: number | null;
  rtt?: number | null;
  lastOnline?: number | null;
  lastOffline?: number | null;
}

/**
 * Reports live network connectivity — `navigator.onLine` plus, where the
 * Network Information API is available, connection type and effective
 * speed. Reflects `is-mounted` so CSS can distinguish "not yet upgraded"
 * from a genuine offline state.
 *
 * The Network Information API (`connection-type` / `effective-type` /
 * `downlink` / `rtt`) is Chromium-only — unsupported in Safari and
 * Firefox, where those fields stay `null` and only `is-online` /
 * `network-status-online` / `network-status-offline` are meaningful. See
 * `INTERNAL.md` for known `navigator.onLine` reliability caveats.
 *
 * @fires network-status-online - Dispatched when the browser transitions
 *   from offline to online. `event.detail` is the full `.data` payload.
 * @fires network-status-offline - Dispatched when the browser transitions
 *   from online to offline. `event.detail` is the full `.data` payload.
 * @fires network-status-change - Dispatched when connection details
 *   change without an online/offline transition (Network Information API
 *   only). `event.detail` is the full `.data` payload.
 */
export const NetworkStatus = Nucleus({
  tag: "network-status",
  reflectDefaultProps: ["isMounted"],
  props: {
    // state
    /**
     * @state
     * Full connectivity snapshot: `{ isOnline, connectionType,
     * effectiveType, downlink, rtt, lastOnline, lastOffline }`. The same
     * object dispatched as `event.detail` on every fired event.
     */
    data: Object as unknown as ConstructorType<NetworkStatusProvision>,
    /**
     * @state
     * Current `navigator.onLine` value.
     */
    isOnline: Boolean,
    /**
     * @state
     * Connection type (`wifi`, `cellular`, `ethernet`, …) from the
     * Network Information API. `null` where unsupported (Safari,
     * Firefox).
     */
    connectionType: String,
    /**
     * @state
     * Effective connection type (`4g`, `3g`, `2g`, `slow-2g`) from the
     * Network Information API. `null` where unsupported (Safari,
     * Firefox).
     */
    effectiveType: String,
    // private
    networkConnection: Object as unknown as ConstructorType<NetworkConnection>,
  },
})
  .defineMethods({
    setNetworkData: (
      { isOnline, networkConnection, data },
      argData: { isOnline?: boolean } | undefined = {}
    ) => {
      const _isOnline = argData.isOnline ?? isOnline;
      const isOnlineChanged = isOnline !== _isOnline;
      const _connectionType = networkConnection?.type;
      const _effectiveType = networkConnection?.effectiveType;
      const newData = {
        isOnline: _isOnline,
        connectionType: _connectionType,
        effectiveType: _effectiveType,
        downlink: networkConnection?.downlink,
        rtt: networkConnection?.rtt,
        lastOnline:
          isOnlineChanged && _isOnline ? Date.now() : data?.lastOnline,
        lastOffline:
          isOnlineChanged && !_isOnline ? Date.now() : data?.lastOffline,
      };
      return {
        isOnline: _isOnline,
        connectionType: _connectionType,
        effectiveType: _effectiveType,
        data: newData as NetworkStatusProvision,
        // if network status changed, emit the relevant event. If not, emit an update event
        emit: [
          `network-status-${
            isOnlineChanged ? (_isOnline ? "online" : "offline") : "change"
          }`,
          { detail: newData },
        ],
      };
    },
    handleOnline: () => ({
      setNetworkData: [{ isOnline: true }],
    }),
    handleOffline: () => ({
      setNetworkData: [{ isOnline: false }],
    }),
    handleChange: () => ({
      setNetworkData: [],
    }),
  })
  .onConnected(({ isMoving, handleOnline, handleOffline, handleChange }) => {
    // if moving, no need to tear down and rebuild everything
    if (isMoving) return;

    // Set up event listeners
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Get initial networkConnection info
    const networkConnection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection;

    networkConnection?.addEventListener("change", handleChange);

    return [
      { networkConnection },
      {
        setNetworkData: [
          {
            isOnline: navigator.onLine,
          },
        ],
      },
    ];
  })
  .onDisconnected(
    ({
      isMoving,
      handleOnline,
      handleOffline,
      handleChange,
      networkConnection,
    }) => {
      // if moving, no need to tear down and rebuild everything
      if (isMoving) return;
      // Clean up event listeners
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      networkConnection?.removeEventListener("change", handleChange);
      return {
        networkConnection: null,
      };
    }
  );
