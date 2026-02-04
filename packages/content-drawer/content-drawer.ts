import { Nucleus, ConstructorType } from "@excom-dev/nucleus";
import { CloseWatcher } from "@excom-dev/uikit-shims";

export const ContentDrawer = Nucleus({
  tag: "content-drawer",
  props: {
    // options
    anchorSide: String,
    // isModal means drawer is globally dismissable via click outside or escape key
    isModal: Boolean,
    // hybrid
    isOpen: Boolean,
    // private state
    closeWatcher: Object as unknown as ConstructorType<CloseWatcher>,
  },
})
  .defineMethods({
    handleDocumentClick: (element, e: MouseEvent) =>
      element.isOpen &&
      e.target instanceof Node &&
      !element.contains(e.target) && {
        isOpen: false,
      },
    handleClose: () => ({
      isOpen: false,
    }),
  })
  .onDisconnected(destroyWatchers)
  .onPropUnset("isOpen", destroyWatchers)
  .onPropSet(
    "isOpen",
    ({ isModal, closeWatcher, handleClose, handleDocumentClick }) => {
      if (isModal) {
        // click on document outside of drawer
        document.body.removeEventListener("mouseup", handleDocumentClick);
        document.body.addEventListener("mouseup", handleDocumentClick);
        if (!closeWatcher) {
          // escape keys and other escape inputs
          const newWatcher = new CloseWatcher();
          newWatcher.addEventListener("close", handleClose);
          return {
            closeWatcher: newWatcher,
          };
        }
      }
    }
  )
  .onEvent("content-drawer-close", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: false,
    };
  })
  .onEvent("content-drawer-open", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: true,
    };
  })
  .onEvent("content-drawer-toggle", ({ isOpen }, e) => {
    e.stopPropagation();
    return {
      isOpen: !isOpen,
    };
  });

function destroyWatchers({
  closeWatcher,
  handleClose,
  handleDocumentClick,
}) {
  // clean up document event listener
  document.body.removeEventListener("mouseup", handleDocumentClick);
  if (closeWatcher) {
    // closewatcher
    closeWatcher.removeEventListener("close", handleClose);
    closeWatcher.destroy();
    return {
      closeWatcher: null,
    };
  }
}
