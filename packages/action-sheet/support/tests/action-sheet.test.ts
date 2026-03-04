import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("action-sheet", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("opens, closes, toggles from events", async () => {
    document.body.innerHTML = `<action-sheet></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet")!;
    expect(actionSheet.isOpen).toBeNull();
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).toBe(0);
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-close"));
    expect(actionSheet.isOpen).toBeNull();
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).toBe(0);
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).toBeNull();
  });

  it("disappears after a set time", async () => {
    document.body.innerHTML = `<action-sheet disappear-after="0.1"></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet")!;
    expect(actionSheet.isOpen).toBeNull();
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).toBe(0);
    await wait(100);
    expect(actionSheet.isOpen).toBeNull();
  });

  it("closes when another action sheet with same name opens", async () => {
    document.body.innerHTML = `
      <action-sheet singleton-name="foo"></action-sheet>
      <action-sheet singleton-name="foo"></action-sheet>
    `;
    const actionSheet1 = document.querySelector(
      "action-sheet:first-of-type"
    ) as HTMLActionSheetElement;
    const actionSheet2 = document.querySelector(
      "action-sheet:last-of-type"
    ) as HTMLActionSheetElement;
    expect(actionSheet1.isOpen).toBeNull();
    expect(actionSheet2.isOpen).toBeNull();
    actionSheet1.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet1.isOpen).toBe(0);
    expect(actionSheet2.isOpen).toBeNull();
  });

  it("is-open will not accept negative numbers", () => {
    document.body.innerHTML = `<action-sheet></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet")!;
    actionSheet.isOpen = -1;
    expect(actionSheet.isOpen).toBeNull();
  });
});
