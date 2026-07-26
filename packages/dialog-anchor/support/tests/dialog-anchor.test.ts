import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("dialog-anchor", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("opens and closes dialog properly", async () => {
    fixture<HTMLDivElement>(
      `<div>
        <dialog-anchor target-ref="dialog" id="c"></dialog-anchor>
      </div>
      <dialog>
        <dialog-anchor id="b"></dialog-anchor>
      </dialog>
      <dialog-anchor is-modal target-ref="dialog:has(+:scope)" id="a"></dialog-anchor>`,
    );
    const dialogAnchor1 = document.querySelector(
      "#a",
    ) as HTMLDialogAnchorElement;
    const dialogAnchor2 = document.querySelector(
      "#b",
    ) as HTMLDialogAnchorElement;
    const dialogAnchor3 = document.querySelector(
      "#c",
    ) as HTMLDialogAnchorElement;
    const dialog = document.querySelector("dialog")!;
    const showSpy = vi.spyOn(dialog, "show");
    const showModalSpy = vi.spyOn(dialog, "showModal");
    const closeSpy = vi.spyOn(dialog, "close");

    expect(dialog.open).toBe(false);

    // modal, previous sibling
    dialogAnchor1.dispatchEvent(new Event("click"));
    expect(showModalSpy).toHaveBeenCalled();
    expect(showSpy).not.toHaveBeenCalled();
    expect(closeSpy).not.toHaveBeenCalled();

    // close, child
    dialogAnchor2.dispatchEvent(new Event("click"));
    expect(closeSpy).toHaveBeenCalled();

    // non-modal, target-ref
    dialogAnchor3.dispatchEvent(new Event("click"));
    expect(showSpy).toHaveBeenCalled();
    expect(dialog.open).toBe(true);

    // toggle
    dialogAnchor3.dispatchEvent(new Event("click"));
    expect(closeSpy).toHaveBeenCalledTimes(2);
  });
});
