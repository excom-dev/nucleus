import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
  waitForEvent,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("provider-orientation", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("defines the provider-orientation custom element", () => {
    expect(customElements.get("provider-orientation")).toBeTruthy();
  });

  describe("makeRequest (Android / desktop — no requestPermission)", () => {
    it("adds deviceorientationabsolute listener on connect when available", () => {
      const addSpy = vi.spyOn(window, "addEventListener");
      (window as any).ondeviceorientationabsolute = null;

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      expect(addSpy).toHaveBeenCalledWith(
        "deviceorientationabsolute",
        expect.any(Function),
        true,
      );
      expect(el).dom.to.equalTag(
        `<provider-orientation is-success></provider-orientation>`,
      );

      delete (window as any).ondeviceorientationabsolute;
    });

    it("falls back to deviceorientation when absolute is not available", () => {
      const addSpy = vi.spyOn(window, "addEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      expect(addSpy).toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
      expect(el).dom.to.equalTag(
        `<provider-orientation is-success></provider-orientation>`,
      );
    });

    it("does not auto-request when isPaused is set", () => {
      const addSpy = vi.spyOn(window, "addEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation is-paused></provider-orientation>`,
      );

      expect(addSpy).not.toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
      expect(el).dom.to.equalTag(
        `<provider-orientation is-paused></provider-orientation>`,
      );
    });

    it("requests when isPaused is unset", () => {
      const addSpy = vi.spyOn(window, "addEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation is-paused></provider-orientation>`,
      );

      expect(addSpy).not.toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );

      el.isPaused = false;

      expect(addSpy).toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
    });

    it("requests via provider-orientation-request event", () => {
      const addSpy = vi.spyOn(window, "addEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation is-paused></provider-orientation>`,
      );

      el.dispatchEvent(new CustomEvent("provider-orientation-request"));

      expect(addSpy).toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
    });
  });

  describe("makeRequest (iOS — requestPermission)", () => {
    it("adds listener when permission is granted", async () => {
      const addSpy = vi.spyOn(window, "addEventListener");
      vi.stubGlobal("DeviceOrientationEvent", {
        requestPermission: () => Promise.resolve("granted"),
      });

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      expect(el.isRequesting).toBe(true);

      await wait(10);

      expect(addSpy).toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
    });

    it("emits error when permission is denied", async () => {
      vi.stubGlobal("DeviceOrientationEvent", {
        requestPermission: () => Promise.resolve("denied"),
      });

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      await waitForEvent(el, "provider-orientation-error");

      expect(el).dom.to.equalTag(
        `<provider-orientation is-error></provider-orientation>`,
      );
    });

    it("emits error when permission promise rejects", async () => {
      vi.stubGlobal("DeviceOrientationEvent", {
        requestPermission: () => Promise.reject(new Error("fail")),
      });

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      await waitForEvent(el, "provider-orientation-error");

      expect(el).dom.to.equalTag(
        `<provider-orientation is-error></provider-orientation>`,
      );
    });
  });

  describe("compassHandler", () => {
    it("calculates bearing from webkitCompassHeading (iOS)", async () => {
      let compassHandler: Function;
      vi.spyOn(window, "addEventListener").mockImplementation(
        (type: string, handler: any) => {
          if (type === "deviceorientation") compassHandler = handler;
        },
      );

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      const successPromise = waitForEvent(el, "provider-orientation-success");

      compassHandler!({ webkitCompassHeading: 180 });

      await successPromise;

      expect(el.data).toEqual({ bearing: 180, alpha: undefined });
    });

    it("calculates bearing from alpha with absolute (Android)", async () => {
      let compassHandler: Function;
      (window as any).ondeviceorientationabsolute = null;
      vi.spyOn(window, "addEventListener").mockImplementation(
        (type: string, handler: any) => {
          if (type === "deviceorientationabsolute") compassHandler = handler;
        },
      );

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      const successPromise = waitForEvent(el, "provider-orientation-success");

      compassHandler!({ alpha: 90, absolute: true });

      await successPromise;

      expect(el.data).toEqual({ bearing: 270, alpha: 90 });

      delete (window as any).ondeviceorientationabsolute;
    });

    it("ignores events without valid heading data", () => {
      let compassHandler: Function;
      vi.spyOn(window, "addEventListener").mockImplementation(
        (type: string, handler: any) => {
          if (type === "deviceorientation") compassHandler = handler;
        },
      );

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      const spy = vi.fn();
      el.addEventListener("provider-orientation-success", spy);

      compassHandler!({ alpha: 90, absolute: false });

      expect(spy).not.toHaveBeenCalled();
    });

    it("throttles updates based on compassThrottleMs", async () => {
      let compassHandler: Function;
      vi.spyOn(window, "addEventListener").mockImplementation(
        (type: string, handler: any) => {
          if (type === "deviceorientation") compassHandler = handler;
        },
      );

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation compass-throttle-ms="200"></provider-orientation>`,
      );

      const spy = vi.fn();
      el.addEventListener("provider-orientation-success", spy);

      let now = 1000;
      vi.spyOn(Date, "now").mockImplementation(() => now);

      compassHandler!({ webkitCompassHeading: 90 });
      expect(spy).toHaveBeenCalledTimes(1);

      now = 1100;
      compassHandler!({ webkitCompassHeading: 180 });
      expect(spy).toHaveBeenCalledTimes(1);

      now = 1200;
      compassHandler!({ webkitCompassHeading: 270 });
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });

  describe("state management", () => {
    it("sets data and isSuccess on compass success", async () => {
      let compassHandler: Function;
      vi.spyOn(window, "addEventListener").mockImplementation(
        (type: string, handler: any) => {
          if (type === "deviceorientation") compassHandler = handler;
        },
      );

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      await waitForEvent(el, "provider-orientation-success", () => {
        compassHandler!({ webkitCompassHeading: 45 });
      });

      expect(el.isSuccess).toBe(true);
      expect(el.isError).toBeFalsy();
      expect(el.data).toEqual({ bearing: 45, alpha: undefined });
    });

    it("sets data and isError on permission denial", async () => {
      vi.stubGlobal("DeviceOrientationEvent", {
        requestPermission: () => Promise.resolve("denied"),
      });

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      await waitForEvent(el, "provider-orientation-error");

      expect(el).dom.to.equalTag(
        `<provider-orientation is-error></provider-orientation>`,
      );
      expect(el.data).toBe("Device orientation permission denied");
    });
  });

  describe("disconnect", () => {
    it("removes deviceorientation listener on disconnect", async () => {
      const removeSpy = vi.spyOn(window, "removeEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      el.remove();
      await wait(0);

      expect(removeSpy).toHaveBeenCalledWith(
        "deviceorientation",
        expect.any(Function),
        true,
      );
    });

    it("removes deviceorientationabsolute listener when available", async () => {
      (window as any).ondeviceorientationabsolute = null;
      const removeSpy = vi.spyOn(window, "removeEventListener");

      const el = fixture<HTMLProviderOrientationElement>(
        `<provider-orientation></provider-orientation>`,
      );

      el.remove();
      await wait(0);

      expect(removeSpy).toHaveBeenCalledWith(
        "deviceorientationabsolute",
        expect.any(Function),
        true,
      );

      delete (window as any).ondeviceorientationabsolute;
    });
  });
});
