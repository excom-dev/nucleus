import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { fixture, wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("detect-features", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("detects feature support status", async () => {
    const el = fixture<HTMLDetectFeaturesElement>(
      `<detect-features></detect-features>`,
    );
    expect(el).dom.to.equalTag(`<detect-features full-support="geolocation" no-support="vibrate"></detect-features>`);
  });
});
