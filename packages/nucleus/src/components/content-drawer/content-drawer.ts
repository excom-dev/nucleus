import { Nucleus } from "../../nucleus";
import CloseWatcher from "./close-watcher-polyfill.js";

export const ContentDrawer = Nucleus({
  tag: "content-drawer",
  props: {
    open: "boolean",
    // isModal means drawer is globally dismissable via click outside or escape key
    isModal: "boolean",
    direction: "string",
    watcher: "object",
    handleDocumentClick: "effector",
    handleClose: "effector",
  },
});

type CustomElement = typeof ContentDrawer.Element;

ContentDrawer.onConstructed((element) => ({
  handleDocumentClick: (e: MouseEvent) =>
    element.open &&
    e.target instanceof Node &&
    !element.contains(e.target) && {
      open: false,
    },
  handleClose: () => ({
    open: false,
  }),
}))
  .onDisconnected(destroyWatchers)
  .onPropUnset("open", destroyWatchers)
  .onPropSet(
    "open",
    ({ isModal, watcher, handleClose, handleDocumentClick }) => {
      if (isModal) {
        // click on document outside of drawer
        document.body.removeEventListener("mouseup", handleDocumentClick);
        document.body.addEventListener("mouseup", handleDocumentClick);
        if (!watcher) {
          // escape keys and other escape inputs
          const newWatcher = new CloseWatcher();
          newWatcher.addEventListener("close", handleClose);
          return {
            watcher: newWatcher,
          };
        }
      }
    }
  )
  .onEvent("content-drawer-close", (e) => {
    e.stopPropagation();
    return {
      open: false,
    };
  })
  .onEvent("content-drawer-open", (e) => {
    e.stopPropagation();
    return {
      open: true,
    };
  })
  .onEvent("content-drawer-toggle", (e) => {
    e.stopPropagation();
    return {
      open: !e.currentTarget.open,
    };
  });

function destroyWatchers({
  watcher,
  handleClose,
  handleDocumentClick,
}: CustomElement) {
  // clean up document event listener
  document.body.removeEventListener("mouseup", handleDocumentClick);
  if (watcher) {
    // closewatcher
    watcher.removeEventListener("close", handleClose);
    watcher.destroy();
    return {
      watcher: null,
    };
  }
}
