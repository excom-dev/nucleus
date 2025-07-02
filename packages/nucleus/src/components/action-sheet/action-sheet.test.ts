// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import "./define";
import { wait } from "../../common/utils";

describe("action-sheet", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("opens, closes, toggles from events", async () => {
    document.body.innerHTML = `<action-sheet></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet")!;
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).to.be.true;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-close"));
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).to.be.true;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).to.be.false;
  });

  it("disappears after a set time", async () => {
    document.body.innerHTML = `<action-sheet disappear-after="0.1"></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet")!;
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).to.be.true;
    await wait(100);
    expect(actionSheet.isOpen).to.be.false;
  });

  it("closes when another action sheet with same name opens", async () => {
    document.body.innerHTML = `
      <action-sheet singleton-name="foo"></action-sheet>
      <action-sheet singleton-name="foo"></action-sheet>
    `;
    const actionSheet1 = document.querySelector("action-sheet:first-of-type") as HTMLActionSheetElement;
    const actionSheet2 = document.querySelector("action-sheet:last-of-type") as HTMLActionSheetElement;
    expect(actionSheet1.isOpen).to.be.false;
    expect(actionSheet2.isOpen).to.be.false;
    actionSheet1.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet1.isOpen).to.be.true;
    expect(actionSheet2.isOpen).to.be.false;
  });
});
