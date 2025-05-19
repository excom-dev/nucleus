// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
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
};

if (!navigator.geolocation) {
  Object.defineProperty(navigator, "geolocation", {
    value: {
      getCurrentPosition: vi.fn((success) => {
        success(mockResponse);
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
    const providerGeolocation = document.querySelector("provider-geolocation");

    // test is-paused
    expect(providerGeolocation.isPaused).toBe(true);
    expect(providerGeolocation.isRequesting).toBe(false);
    expect(providerGeolocation.isSuccess).toBe(false);
    expect(providerGeolocation.isError).toBe(false);
    expect(providerGeolocation.data).toBeUndefined();
    expect(providerGeolocation.geoPromise).toBeUndefined();
    providerGeolocation.isPaused = false;
    expect(providerGeolocation.geoPromise).not.toBe(undefined);
    expect(providerGeolocation.isRequesting).toBe(true);

    await providerGeolocation.geoPromise;
    // wait 1 ms
    await new Promise((resolve) => setTimeout(resolve, 1));
    expect(providerGeolocation.isRequesting).toBe(false);
    expect(providerGeolocation.isSuccess).toBe(true);
    expect(providerGeolocation.isError).toBe(false);
    expect(providerGeolocation.data).toEqual(mockResponse);
  });
});
