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

describe("content-drawer", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("has opens, closes and toggles from events", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer></content-drawer>`,
    );
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-open></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-close"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-toggle"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-open></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-toggle"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer></content-drawer>`,
    );
  });

  it("should close when clicking on the body", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer is-modal></content-drawer>`,
    );
    const documentClickSpy = vi.spyOn(contentDrawer, "handleDocumentClick");

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal is-open></content-drawer>`,
    );

    document.body.dispatchEvent(new MouseEvent("mouseup"));
    expect(documentClickSpy).toHaveBeenCalled();
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal></content-drawer>`,
    );
  });

  it("should close via CloseWatcher when pressing escape", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer is-modal></content-drawer>`,
    );
    const closeWatcherSpy = vi.spyOn(contentDrawer, "handleClose");

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal is-open></content-drawer>`,
    );

    contentDrawer.closeWatcher?.dispatchEvent(new Event("close"));
    expect(closeWatcherSpy).toHaveBeenCalled();
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal></content-drawer>`,
    );
  });

  it("should not close when clicking inside the drawer", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer is-modal></content-drawer>`,
    );

    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal is-open></content-drawer>`,
    );

    const drawerContent = document.createElement("div");
    contentDrawer.appendChild(drawerContent);
    drawerContent.dispatchEvent(new MouseEvent("mouseup"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal is-open></content-drawer>`,
    );
  });

  it("should clean up event listeners on disconnect", async () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer is-modal></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-modal is-open></content-drawer>`,
    );
    // @ts-expect-error
    const destroySpy = vi.spyOn(contentDrawer.closeWatcher, "destroy");
    const bodyRemoveHandlerSpy = vi.spyOn(document.body, "removeEventListener");
    const closeWatcherRemoveHandlerSpy = vi.spyOn(
      // @ts-expect-error
      contentDrawer.closeWatcher,
      "removeEventListener",
    );
    contentDrawer.remove();
    await wait(0);
    expect(bodyRemoveHandlerSpy).toHaveBeenCalledWith(
      "mouseup",
      contentDrawer.handleDocumentClick,
    );
    expect(closeWatcherRemoveHandlerSpy).toHaveBeenCalledWith(
      "close",
      contentDrawer.handleClose,
    );
    expect(contentDrawer.closeWatcher).toBeNull();
    expect(destroySpy).toHaveBeenCalled();
  });

  it("should not add event listeners if isModal is false", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer></content-drawer>`,
    );
    const bodyAddHandlerSpy = vi.spyOn(document.body, "addEventListener");
    const bodyRemoveHandlerSpy = vi.spyOn(document.body, "removeEventListener");
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(bodyAddHandlerSpy).not.toHaveBeenCalled();
    expect(bodyRemoveHandlerSpy).not.toHaveBeenCalled();
  });

  it("should close if clicked on content-drawer-overlay", () => {
    const contentDrawer = fixture<HTMLContentDrawerElement>(
      `<content-drawer></content-drawer>
       <content-drawer-overlay></content-drawer-overlay>`,
    );
    const overlay = contentDrawer.nextElementSibling!;
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer></content-drawer>`,
    );
    contentDrawer.dispatchEvent(new CustomEvent("content-drawer-open"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer is-open></content-drawer>`,
    );
    overlay.dispatchEvent(new CustomEvent("click"));
    expect(contentDrawer).dom.to.equalTag(
      `<content-drawer></content-drawer>`,
    );
  });
});
