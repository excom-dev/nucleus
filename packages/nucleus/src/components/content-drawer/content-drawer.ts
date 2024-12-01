import { Nucleus, functionalMutator } from "../../nucleus";
import "./close-watcher-polyfill.js";

export const ContentDrawer = Nucleus({
  tag: "content-drawer",
  props: {
    open: "boolean",
    // isModal means drawer is globally dismissable via click outside or escape key
    isModal: "boolean",
    direction: "string",
    watcher: "object",
    handleDocumentClick: "object",
    handleClose: "object",
  },
})
  .onConstructed((el) => ({
    handleDocumentClick: functionalMutator(el, (e: MouseEvent) => {
      return (
        el.open &&
        e.target instanceof Node &&
        !el.contains(e.target) && {
          open: false,
        }
      );
    }),
    handleClose: functionalMutator(el, () => {
      return {
        open: false,
      };
    })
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

function destroyWatchers({ watcher, handleClose, handleDocumentClick }) {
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
