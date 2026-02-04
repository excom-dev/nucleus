// @vitest-environment happy-dom
import {
  describe,
  it,
  expect,
  afterEach,
  beforeAll,
  vi,
  afterAll,
} from "@excom-dev/heft-rig/node_modules/vitest";
import "./index";

describe("network-status", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  beforeAll(() => {
    // Mock navigator.onLine
    Object.defineProperty(navigator, "onLine", {
      writable: true,
      value: true,
    });
  });

  it("responds to online/offline/change events", () => {
    const _c = navigator.connection;
    const mockNetworkConnection = new EventTarget();
    Object.assign(mockNetworkConnection, {
      type: "cellular",
      effectiveType: "4g",
      downlink: 10,
      rtt: 50,
    });
    (navigator as any).connection = mockNetworkConnection;

    const networkStatus = document.createElement("network-status");
    document.body.appendChild(networkStatus);

    // state when connected
    expect(networkStatus.isOnline).toBe(true);
    expect(networkStatus.connectionType).toBe("cellular");
    expect(networkStatus.effectiveType).toBe("4g");
    expect(networkStatus.data?.downlink).toBe(10);
    expect(networkStatus.data?.rtt).toBe(50);
    expect(networkStatus.data?.lastOnline).toBeDefined();
    expect(networkStatus.data?.lastOffline).toBeUndefined();

    // Simulate going offline
    Object.defineProperty(navigator, "onLine", { value: false });
    window.dispatchEvent(new Event("offline"));
    expect(networkStatus.isOnline).toBe(false);
    expect(networkStatus.connectionType).toBe("cellular");
    expect(networkStatus.effectiveType).toBe("4g");
    expect(networkStatus.data?.downlink).toBe(10);
    expect(networkStatus.data?.rtt).toBe(50);
    expect(networkStatus.data?.lastOnline).toBeDefined();
    expect(networkStatus.data?.lastOffline).toBeDefined();

    // Simulate going online
    Object.defineProperty(navigator, "onLine", { value: true });
    window.dispatchEvent(new Event("online"));
    expect(networkStatus.isOnline).toBe(true);
    expect(networkStatus.connectionType).toBe("cellular");
    expect(networkStatus.effectiveType).toBe("4g");
    expect(networkStatus.data?.downlink).toBe(10);
    expect(networkStatus.data?.rtt).toBe(50);
    expect(networkStatus.data?.lastOnline).toBeDefined();
    expect(networkStatus.data?.lastOffline).toBeDefined();

    // Simulate network change
    (mockNetworkConnection as any).type = "wifi";
    (mockNetworkConnection as any).effectiveType = null;
    (mockNetworkConnection as any).downlink = 20;
    (mockNetworkConnection as any).rtt = 100;
    mockNetworkConnection.dispatchEvent(new Event("change"));
    expect(networkStatus.isOnline).toBe(true);
    expect(networkStatus.connectionType).toBe("wifi");
    expect(networkStatus.effectiveType).toBe(null);
    expect(networkStatus.data?.downlink).toBe(20);
    expect(networkStatus.data?.rtt).toBe(100);
    expect(networkStatus.data?.lastOnline).toBeDefined();
    expect(networkStatus.data?.lastOffline).toBeDefined();

    (navigator as any).connection = _c;
  });

  afterAll(() => {
    vi.clearAllMocks();
  });
});
