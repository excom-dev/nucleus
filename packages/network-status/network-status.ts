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

export const NetworkStatus = Nucleus({
  tag: "network-status",
  reflectDefaultProps: ["isMounted"],
  props: {
    // state
    data: Object as unknown as ConstructorType<NetworkStatusProvision>,
    isOnline: Boolean,
    connectionType: String,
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
    // if moving, no need to tear down and rebuild everything.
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
