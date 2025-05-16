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

describe("geolocation-provider", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("gets coordinates", async () => {
    document.body.innerHTML = `<geolocation-provider is-paused></geolocation-provider>`;
    const geolocationProvider = document.querySelector("geolocation-provider");

    // test is-paused
    expect(geolocationProvider.isPaused).toBe(true);
    expect(geolocationProvider.isRequesting).toBe(false);
    expect(geolocationProvider.isSuccess).toBe(false);
    expect(geolocationProvider.isError).toBe(false);
    expect(geolocationProvider.data).toBeUndefined();
    expect(geolocationProvider.geoPromise).toBeUndefined();
    geolocationProvider.isPaused = false;
    expect(geolocationProvider.geoPromise).not.toBe(undefined);
    expect(geolocationProvider.isRequesting).toBe(true);

    await geolocationProvider.geoPromise;
    // wait 1 ms
    await new Promise((resolve) => setTimeout(resolve, 1));
    expect(geolocationProvider.isRequesting).toBe(false);
    expect(geolocationProvider.isSuccess).toBe(true);
    expect(geolocationProvider.isError).toBe(false);
    expect(geolocationProvider.data).toEqual(mockResponse);
  });
});
