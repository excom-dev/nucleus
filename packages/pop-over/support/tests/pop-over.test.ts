import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("pop-over", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("opens, closes, and toggles via event", async () => {
    const popOver = fixture<HTMLPopOverElement>(
      `<pop-over></pop-over>`,
    );
    expect(popOver).dom.to.equalTag(`<pop-over></pop-over>`);
    popOver.dispatchEvent(new CustomEvent("pop-over-open"));
    expect(popOver).dom.to.equalTag(`<pop-over is-open></pop-over>`);
    popOver.dispatchEvent(new CustomEvent("pop-over-close"));
    expect(popOver).dom.to.equalTag(`<pop-over></pop-over>`);
    popOver.dispatchEvent(new CustomEvent("pop-over-toggle"));
    expect(popOver).dom.to.equalTag(`<pop-over is-open></pop-over>`);
    popOver.dispatchEvent(new CustomEvent("pop-over-toggle"));
    expect(popOver).dom.to.equalTag(`<pop-over></pop-over>`);
  });
});
