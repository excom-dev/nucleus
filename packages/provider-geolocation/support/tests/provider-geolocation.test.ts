import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
  waitForEvent,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

const mockPosition = {
  coords: {
    latitude: 37.7749,
    longitude: -122.4194,
    accuracy: 100,
    altitude: 50,
    altitudeAccuracy: 10,
    heading: 90,
    speed: 5,
  },
  timestamp: 1700000000000,
};

const expectedData = {
  coords: {
    latitude: 37.7749,
    longitude: -122.4194,
    accuracy: 100,
    altitude: 50,
    altitudeAccuracy: 10,
    heading: 90,
    speed: 5,
    timestamp: 1700000000000,
  },
};

const mockGeoError = {
  code: 1,
  message: "User denied Geolocation",
  PERMISSION_DENIED: 1,
  POSITION_UNAVAILABLE: 2,
  TIMEOUT: 3,
};

describe("provider-geolocation", () => {
  let geo: {
    getCurrentPosition: ReturnType<typeof vi.fn>;
    watchPosition: ReturnType<typeof vi.fn>;
    clearWatch: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    geo = {
      getCurrentPosition: vi.fn((success) => {
        setTimeout(() => success(mockPosition), 0);
      }),
      watchPosition: vi.fn((success) => {
        setTimeout(() => success(mockPosition), 0);
        return 42;
      }),
      clearWatch: vi.fn(),
    };
    Object.defineProperty(navigator, "geolocation", {
      value: geo,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("does not request when paused", () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation is-paused></provider-geolocation>`,
    );
    expect(el).dom.to.equalTag(
      `<provider-geolocation is-paused></provider-geolocation>`,
    );
    expect(el.isPaused).toBe(true);
    expect(el.isRequesting).toBe(false);
    expect(el.isSuccess).toBe(false);
    expect(el.isError).toBe(false);
    expect(el.data).toBe(null);
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it("gets coordinates on connect", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation></provider-geolocation>`,
    );
    expect(el.isRequesting).toBe(true);
    expect(geo.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { maximumAge: 60000, timeout: Infinity, enableHighAccuracy: false },
    );

    await waitForEvent(el, "provider-geolocation-success");

    expect(el).dom.to.equalTag(
      `<provider-geolocation is-success></provider-geolocation>`,
    );
    expect(el.isRequesting).toBe(false);
    expect(el.isSuccess).toBe(true);
    expect(el.isError).toBe(false);
    expect(el.data).toEqual(expectedData);
  });

  it("requests when isPaused is unset", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation is-paused></provider-geolocation>`,
    );
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();

    el.isPaused = false;
    expect(el.isRequesting).toBe(true);
    expect(geo.getCurrentPosition).toHaveBeenCalled();

    await waitForEvent(el, "provider-geolocation-success");
    expect(el.isSuccess).toBe(true);
    expect(el.data).toEqual(expectedData);
  });

  it("handles geolocation error", async () => {
    geo.getCurrentPosition.mockImplementation((_success, error) => {
      setTimeout(() => error(mockGeoError), 0);
    });

    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation></provider-geolocation>`,
    );
    expect(el.isRequesting).toBe(true);

    await waitForEvent(el, "provider-geolocation-error");

    expect(el).dom.to.equalTag(
      `<provider-geolocation is-error></provider-geolocation>`,
    );
    expect(el.isRequesting).toBe(false);
    expect(el.isSuccess).toBe(false);
    expect(el.isError).toBe(true);
    expect(el.data).toEqual(mockGeoError);
  });

  it("uses mock coordinates", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation mock-coords="-122.4194 37.7749"></provider-geolocation>`,
    );
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();

    await waitForEvent(el, "provider-geolocation-success");

    expect(el.isSuccess).toBe(true);
    expect(el.data).toEqual({
      coords: {
        longitude: -122.4194,
        latitude: 37.7749,
        altitude: undefined,
        accuracy: undefined,
        altitudeAccuracy: undefined,
        heading: undefined,
        speed: undefined,
        timestamp: undefined,
      },
    });
  });

  it("uses watchPosition when configured", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation watch-position></provider-geolocation>`,
    );
    expect(geo.watchPosition).toHaveBeenCalled();
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();

    await waitForEvent(el, "provider-geolocation-success");
    expect(el.isSuccess).toBe(true);
    expect(el.data).toEqual(expectedData);
  });

  it("sets maximumAge to 0 when using watchPosition", () => {
    fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation watch-position></provider-geolocation>`,
    );
    expect(geo.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ maximumAge: 0 }),
    );
  });

  it("clears watch on disconnect", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation watch-position></provider-geolocation>`,
    );
    await waitForEvent(el, "provider-geolocation-success");

    el.remove();
    await wait(0);
    expect(geo.clearWatch).toHaveBeenCalledWith(42);
  });

  it("re-requests on provider-geolocation-request event", async () => {
    const el = fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation></provider-geolocation>`,
    );
    await waitForEvent(el, "provider-geolocation-success");
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);

    el.dispatchEvent(new CustomEvent("provider-geolocation-request"));
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);

    await waitForEvent(el, "provider-geolocation-success");
    expect(el.isSuccess).toBe(true);
  });

  it("passes custom options to the geolocation API", () => {
    fixture<HTMLProviderGeolocationElement>(
      `<provider-geolocation high-accuracy geo-timeout="5000" maximum-age="30000"></provider-geolocation>`,
    );
    expect(geo.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { maximumAge: 30000, timeout: 5000, enableHighAccuracy: true },
    );
  });
});
