import { Nucleus } from "../../nucleus";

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

export const NetworkStatus = Nucleus({
  tag: "network-status",
  props: {
    // options
    testUrl: String,
    testInterval: Number,
    autoTest: Boolean,
    showIndicator: Boolean,
    showText: Boolean,
    // state
    isOnline: Boolean,
    isConnected: Boolean,
    isTesting: Boolean,
    // connection info (read-only)
    connectionType: String,
    effectiveType: String,
    downlink: Number,
    rtt: Number,
    // timestamps
    lastOnline: Number,
    lastOffline: Number,
    lastTested: Number,
    // private
    connection: Object as unknown as NetworkConnection,
    testTimeoutId: Number,
    intervalId: Number,
  },
})
  .defineMethods({
    handleOnline: (element) => {
      const now = Date.now();
      return {
        isOnline: true,
        lastOnline: now,
        emit: ["network-online", { detail: { timestamp: now } }],
      };
    },
    
    handleOffline: (element) => {
      const now = Date.now();
      return {
        isOnline: false,
        lastOffline: now,
        emit: ["network-offline", { detail: { timestamp: now } }],
      };
    },

    handleConnectionChange: (element) => {
      const { connection } = element;
      if (connection) {
        const updates = {
          connectionType: connection.type || "",
          effectiveType: connection.effectiveType || "",
          downlink: connection.downlink || 0,
          rtt: connection.rtt || 0,
        };
        
        // Also update online status based on connection type
        const isCurrentlyOnline = connection.type !== 'none' && navigator.onLine;
        if (element.isOnline !== isCurrentlyOnline) {
          const now = Date.now();
          Object.assign(updates, {
            isOnline: isCurrentlyOnline,
            ...(isCurrentlyOnline ? { lastOnline: now } : { lastOffline: now }),
          });
        }

        return {
          ...updates,
          emit: ["network-connection-change", { detail: updates }],
        };
      }
    },

    testConnectivity: async (element) => {
      const { testUrl = '/favicon.ico', testTimeoutId } = element;
      
      // Clear any existing timeout
      if (testTimeoutId) {
        clearTimeout(testTimeoutId);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      try {
        element.isTesting = true;
        
        const response = await fetch(testUrl, {
          method: 'HEAD',
          mode: 'no-cors',
          cache: 'no-store',
          signal: controller.signal
        });

        clearTimeout(timeoutId);
        const now = Date.now();
        const isConnected = response.type !== 'error';
        
        return {
          isTesting: false,
          isConnected,
          lastTested: now,
          testTimeoutId: undefined,
          emit: ["network-test-complete", { 
            detail: { 
              isConnected, 
              timestamp: now,
              testUrl 
            } 
          }],
        };
      } catch (error) {
        clearTimeout(timeoutId);
        const now = Date.now();
        
        return {
          isTesting: false,
          isConnected: false,
          lastTested: now,
          testTimeoutId: undefined,
          emit: ["network-test-complete", { 
            detail: { 
              isConnected: false, 
              timestamp: now,
              error: error.message,
              testUrl 
            } 
          }],
        };
      }
    },

    startAutoTest: (element) => {
      const { testInterval = 30000, intervalId } = element;
      
      // Clear existing interval
      if (intervalId) {
        clearInterval(intervalId);
      }

      if (testInterval > 0) {
        const id = setInterval(() => {
          if (navigator.onLine) {
            element.testConnectivity();
          }
        }, testInterval);

        return { intervalId: id };
      }
    },

    stopAutoTest: (element) => {
      const { intervalId } = element;
      if (intervalId) {
        clearInterval(intervalId);
        return { intervalId: undefined };
      }
    },
  })
  .onConnected(({ isMoving, handleOnline, handleOffline, handleConnectionChange, startAutoTest }) => {
    if (isMoving) return;

    // Set up event listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Get initial connection info
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const initialState = {
      isOnline: navigator.onLine,
      connection,
    };

    if (connection) {
      connection.addEventListener('change', handleConnectionChange);
      Object.assign(initialState, {
        connectionType: connection.type || "",
        effectiveType: connection.effectiveType || "",
        downlink: connection.downlink || 0,
        rtt: connection.rtt || 0,
      });
    }

    return initialState;
  })
  .onDisconnected(({ handleOnline, handleOffline, handleConnectionChange, connection, stopAutoTest }) => {
    // Clean up event listeners
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    
    if (connection) {
      connection.removeEventListener('change', handleConnectionChange);
    }

    stopAutoTest();
  })
  .onPropChanged('autoTest', ({ autoTest, startAutoTest, stopAutoTest }) => {
    if (autoTest) {
      startAutoTest();
    } else {
      stopAutoTest();
    }
  })
  .onEvent('click', ({ testConnectivity }, event) => {
    event.preventDefault();
    testConnectivity();
  });