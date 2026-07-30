import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { CloseWatcher } from "@excom-dev/uikit-shims";

/**
 * Panel that slides in from an edge of its positioned parent — nav
 * drawers, filter panels, side menus. Drive open / close / toggle via
 * events; pair with `<content-drawer-overlay>` for a dismissible scrim.
 *
 * @summary Slide-in drawer panel — left, right, top, or bottom.
 *
 * @listens content-drawer-open - Opens the drawer (`is-open` set).
 * @listens content-drawer-close - Closes the drawer (`is-open` unset).
 * @listens content-drawer-toggle - Toggles open / closed.
 */
export const ContentDrawer = Nucleus({
  tag: "content-drawer",
  props: {
    /**
     * @option
     * Edge the drawer slides from.
     * @values left | right | top | bottom
     * @default left
     */
    fromSide: String,
    /**
     * @option
     * Dismiss on outside click or Escape. Unset = dismiss only by firing
     * `content-drawer-close` yourself.
     */
    isModal: Boolean,
    /**
     * @option
     * @state
     * Open state. Toggle directly, or via the `content-drawer-open` /
     * `-close` / `-toggle` events.
     */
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

function destroyWatchers({ closeWatcher, handleClose, handleDocumentClick }) {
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
