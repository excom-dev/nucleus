// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { waitForEvent } from "../../common/test/test-utils";
import "./define";

const mockResponse = {
  coords: {
    latitude: 37.7749,
    longitude: -122.4194,
    accuracy: 100,
    altitude: 0,
    altitudeAccuracy: 0,
    heading: 0,
    speed: 0,
  },
  timestamp: undefined,
};

if (!navigator.geolocation) {
  Object.defineProperty(navigator, "geolocation", {
    value: {
      getCurrentPosition: vi.fn((success) => {
        success({
          coords: {
            latitude: 37.7749,
            longitude: -122.4194,
            accuracy: 100,
            altitude: 0,
            altitudeAccuracy: 0,
            heading: 0,
            speed: 0,
          },
          timestamp: undefined,
        });
      }),
    },
  });
}

describe("provider-geolocation", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("gets coordinates", async () => {
    document.body.innerHTML = `<provider-geolocation is-paused></provider-geolocation>`;
    const providerGeolocation = document.querySelector("provider-geolocation")!;

    // test is-paused
    expect(providerGeolocation.isPaused).toBe(true);
    expect(providerGeolocation.isRequesting).toBe(false);
    expect(providerGeolocation.isSuccess).toBe(false);
    expect(providerGeolocation.isError).toBe(false);
    expect(providerGeolocation.data).toBe(null);
    expect(providerGeolocation.geoPromise).toBe(null);
    providerGeolocation.isPaused = false;
    expect(providerGeolocation.geoPromise).not.toBe(null);
    expect(providerGeolocation.isRequesting).toBe(true);

    await waitForEvent(providerGeolocation, "provider-geolocation-success");

    expect(providerGeolocation.isRequesting).toBe(false);
    expect(providerGeolocation.isSuccess).toBe(true);
    expect(providerGeolocation.isError).toBe(false);
    expect(providerGeolocation.data).toEqual(mockResponse);
  });
});
