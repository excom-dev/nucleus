import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("content-drawer", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("has opens, closes and toggles from events", () => {
    document.body.innerHTML = `<content-drawer></content-drawer>`;
    const contentDrawer = document.querySelector("content-drawer")!;
    expect(contentDrawer.isOpen).to.be.false;
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-close"));
    expect(contentDrawer.isOpen).to.be.false;
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-toggle"));
    expect(contentDrawer.isOpen).to.be.true;
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-toggle"));
    expect(contentDrawer.isOpen).to.be.false;
  });

  it("should close when clicking on the body", () => {
    const contentDrawer = document.createElement("content-drawer");
    contentDrawer.isModal = true;
    const documentClickSpy = vi.spyOn(contentDrawer, "handleDocumentClick");
    document.body.appendChild(contentDrawer);

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;

    document.body.dispatchEvent(new MouseEvent("mouseup"));
    expect(documentClickSpy).toHaveBeenCalled();
    expect(contentDrawer.isOpen).to.be.false;
    documentClickSpy.mockRestore();
  });

  it("should close via CloseWatcher when pressing escape", () => {
    const contentDrawer = document.createElement("content-drawer");
    contentDrawer.isModal = true;
    const closeWatcherSpy = vi.spyOn(contentDrawer, "handleClose");
    document.body.appendChild(contentDrawer);

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;

    contentDrawer.closeWatcher?.dispatchEvent(new Event("close"));
    expect(closeWatcherSpy).toHaveBeenCalled();
    expect(contentDrawer.isOpen).to.be.false;
    closeWatcherSpy.mockRestore();
  });

  it("should not close when clicking inside the drawer", () => {
    const contentDrawer = document.createElement("content-drawer");
    contentDrawer.isModal = true;
    document.body.appendChild(contentDrawer);

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;

    const drawerContent = document.createElement("div");
    contentDrawer.appendChild(drawerContent);
    drawerContent.dispatchEvent(new MouseEvent("mouseup"));
    expect(contentDrawer.isOpen).to.be.true;
  });

  it("should clean up event listeners on disconnect", async () => {
    const contentDrawer = document.createElement("content-drawer");
    contentDrawer.isModal = true;
    document.body.appendChild(contentDrawer);
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;
    // @ts-expect-error
    const destroySpy = vi.spyOn(contentDrawer.closeWatcher, "destroy");
    const bodyRemoveHandlerSpy = vi.spyOn(document.body, "removeEventListener");
    const closeWatcherRemoveHandlerSpy = vi.spyOn(
      // @ts-expect-error
      contentDrawer.closeWatcher,
      "removeEventListener"
    );
    contentDrawer.remove();
    await wait(0);
    expect(bodyRemoveHandlerSpy).toHaveBeenCalledWith(
      "mouseup",
      contentDrawer.handleDocumentClick
    );
    expect(closeWatcherRemoveHandlerSpy).toHaveBeenCalledWith(
      "close",
      contentDrawer.handleClose
    );
    expect(contentDrawer.closeWatcher).toBeNull();
    expect(destroySpy).toHaveBeenCalled();
    destroySpy.mockRestore();
    bodyRemoveHandlerSpy.mockRestore();
    closeWatcherRemoveHandlerSpy.mockRestore();
  });

  it("should not add event listeners if isModal is false", () => {
    const contentDrawer = document.createElement("content-drawer");
    contentDrawer.isModal = false;
    const bodyAddHandlerSpy = vi.spyOn(document.body, "addEventListener");
    const bodyRemoveHandlerSpy = vi.spyOn(document.body, "removeEventListener");
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(bodyAddHandlerSpy).not.toHaveBeenCalled();
    expect(bodyRemoveHandlerSpy).not.toHaveBeenCalled();
    contentDrawer.remove();
    bodyAddHandlerSpy.mockRestore();
    bodyRemoveHandlerSpy.mockRestore();
  });

  it("should close if clicked on content-drawer-overlay", () => {
    document.body.innerHTML = `
      <content-drawer></content-drawer>
      <content-drawer-overlay></content-drawer-overlay>
    `;
    const contentDrawer = document.querySelector("content-drawer")!;
    const overlay = document.querySelector("content-drawer-overlay")!;
    expect(contentDrawer.isOpen).to.be.false;
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer.isOpen).to.be.true;
    overlay.dispatchEvent(new CustomEvent("click"));
    expect(contentDrawer.isOpen).to.be.false;
  });
});
