// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import "./define";

describe("action-sheet", () => {
  it("opens, closes, toggles", async () => {
    document.body.innerHTML = `<action-sheet></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet");
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).to.be.true;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-close"));
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).to.be.true;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-toggle"));
    expect(actionSheet.isOpen).to.be.false;
  })

  it("disappears after a set time", async () => {
    document.body.innerHTML = `<action-sheet disappear-after="0.1"></action-sheet>`;
    const actionSheet = document.querySelector("action-sheet");
    expect(actionSheet.isOpen).to.be.false;
    actionSheet.dispatchEvent(new CustomEvent("action-sheet-open"));
    expect(actionSheet.isOpen).to.be.true;
    await new Promise((r) => setTimeout(r, 150));
    expect(actionSheet.isOpen).to.be.false;
  })
})