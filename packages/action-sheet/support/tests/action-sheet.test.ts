import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("action-sheet", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("opens, closes, toggles from events", async () => {
    const actionSheet = fixture<HTMLActionSheetElement>(
      `<action-sheet></action-sheet>`,
    );
    expect(actionSheet).dom.to.equalTag(`<action-sheet></action-sheet>`);
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet).dom.to.equalTag(
      `<action-sheet is-open="0"></action-sheet>`,
    );
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-close"));
    expect(actionSheet).dom.to.equalTag(`<action-sheet></action-sheet>`);
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet).dom.to.equalTag(
      `<action-sheet is-open="0"></action-sheet>`,
    );
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet).dom.to.equalTag(`<action-sheet></action-sheet>`);
  });

  it("disappears after a set time", async () => {
    const actionSheet = fixture<HTMLActionSheetElement>(
      `<action-sheet disappear-after="0.1"></action-sheet>`,
    );
    expect(actionSheet).dom.to.equalTag(
      `<action-sheet disappear-after="0.1"></action-sheet>`,
    );
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet).dom.to.equalTag(
      `<action-sheet disappear-after="0.1" is-open="0"></action-sheet>`,
    );
    await wait(100);
    expect(actionSheet).dom.to.equalTag(
      `<action-sheet disappear-after="0.1"></action-sheet>`,
    );
  });

  it("closes when another action sheet with same name opens", async () => {
    const actionSheet1 = fixture<HTMLActionSheetElement>(
      `<action-sheet singleton-name="foo"></action-sheet>
       <action-sheet singleton-name="foo"></action-sheet>`,
    );
    const actionSheet2 =
      actionSheet1.nextElementSibling as HTMLActionSheetElement;
    expect(actionSheet1).dom.to.equalTag(
      `<action-sheet singleton-name="foo"></action-sheet>`,
    );
    expect(actionSheet2).dom.to.equalTag(
      `<action-sheet singleton-name="foo"></action-sheet>`,
    );
    actionSheet1.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet1).dom.to.equalTag(
      `<action-sheet is-open="0" singleton-name="foo"></action-sheet>`,
    );
    expect(actionSheet2).dom.to.equalTag(
      `<action-sheet singleton-name="foo"></action-sheet>`,
    );
  });

  it("is-open will not accept negative numbers", () => {
    const actionSheet = fixture<HTMLActionSheetElement>(
      `<action-sheet></action-sheet>`,
    );
    actionSheet.isOpen = -1;
    
    // this seems odd, but this is how native elements behave. Example: form.method
    expect(actionSheet).dom.to.equalTag(`<action-sheet is-open="-1"></action-sheet>`);
    expect(actionSheet.isOpen).toBe(null);
  });
});
