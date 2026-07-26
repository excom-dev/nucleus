import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("detect-browser", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("populates browser metadata", async () => {
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      userAgentData: { platform: "macOS" },
      vendor: "Google Inc.",
      platform: "MacIntel",
      language: "en-US",
      languages: ["en-US", "en"],
      cookieEnabled: true,
      doNotTrack: "1",
      maxTouchPoints: 0,
      standalone: false,
      hardwareConcurrency: 16,
      deviceMemory: 8,
    });

    const el = fixture<HTMLDetectBrowserElement>(
      `<detect-browser></detect-browser>`,
    );
    expect(el).dom.to.equalTag(
      `<detect-browser
        browser-engine="blink"
        browser-name="chrome"
        browser-version="120.0.0.0"
        browser-vendor="google inc."
        cookies-enabled
        device-type="desktop"
        do-not-track="1"
        language-id="en-us"
        operating-platform="macos"
        operating-system="macos 10.15"
      ></detect-browser>`,
    );
    expect(el.data).toEqual(
      expect.objectContaining({
        userAgent: expect.any(String),
        languageIds: ["en-US", "en"],
        hardwareConcurrency: 16,
        deviceMemory: 8,
      }),
    );
  });
});
