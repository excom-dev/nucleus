import { Nuke, functionalMutator } from "../../nucleus";
import "./close-watcher-polyfill.js";

export const ContentDrawer = Nuke({
  tag: "content-drawer",
  props: {
    open: "boolean",
    direction: "string",
    watcher: "object",
    handleDocumentClick: "object",
    handleClose: "object",
  },
})
  .onConstructed((el) => ({
    handleDocumentClick: functionalMutator((e) => {
      return (
        el.open &&
        !el.contains(e.target) && {
          open: false,
        }
      );
    }).bind(el),
    handleClose: functionalMutator(() => {
      return {
        open: false,
      };
    }).bind(el),
  }))
  .onDisconnected(destroyWatchers)
  .onPropUnset("open", destroyWatchers)
  .onPropSet("open", ({ watcher, handleClose, handleDocumentClick }) => {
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
  })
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
