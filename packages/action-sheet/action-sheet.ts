import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

/**
 * Bottom / side sheet that slides in over the page. Drive open / close /
 * toggle via events — pair with `<event-handler>` for declarative UX
 * (forms, confirmations, filters).
 *
 * @summary Slide-in sheet — bottom, side, or peek stages.
 *
 * @listens action-sheet-open - Opens to full (`is-open="0"`). Optional
 *   `event.detail` fields merge onto the element (e.g. stage overrides).
 * @listens action-sheet-close - Closes the sheet (`is-open` unset).
 * @listens action-sheet-toggle - Toggles between closed and full open.
 *
 * @fires action-sheet-opened - After open, when `singleton-name` is set.
 *   Also broadcast so sibling sheets sharing that name can close.
 * @fires action-sheet-closed - After close (`is-open` unset).
 */
export const ActionSheet = Nucleus({
  tag: "action-sheet",
  props: {
    /**
     * @option
     * Auto-close after this many seconds once opened — toast-style /
     * transient confirmations.
     */
    disappearAfter: Number,
    /**
     * @option
     * Shared group name. Opening one sheet closes others with the same
     * name (singleton coordination).
     */
    singletonName: String,
    /**
     * @option
     * Edge the sheet slides from. Default is bottom.
     * @values bottom | top | left | right
     * @default bottom
     */
    fromSide: String,
    /**
     * @option
     * @state
     * Open stage. Unset = closed. `0` full, `1` half, `2` peek.
     * @values 0 | 1 | 2
     */
    isOpen: {
      type: Number,
      isValid: (value: number) => value >= 0,
    },
    // private state
    timeoutId: Object as unknown as ConstructorType<
      ReturnType<typeof setTimeout>
    >,
  },
})
  .defineMethods({
    timeoutCallback: () => ({
      isOpen: null,
    }),
    singletonCallback: (element, { detail }: CustomEvent<typeof element>) => {
      if (
        element !== detail &&
        element.singletonName &&
        detail?.singletonName &&
        element.singletonName === detail.singletonName
      ) {
        return {
          isOpen: null,
        };
      }
    },
  })
  .onEvent("action-sheet-open", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: 0,
      ...(e.detail || {}),
    };
  })
  .onEvent("action-sheet-close", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: null,
      ...(e.detail || {}),
    };
  })
  .onEvent("action-sheet-toggle", ({ isOpen }, e) => {
    e.stopPropagation();
    return {
      isOpen: typeof isOpen === "number" ? null : 0,
      ...(e.detail || {}),
    };
  })
  .onPropSet("isOpen", ({ disappearAfter, timeoutId, timeoutCallback }) => {
    // !timeoutId necessary since isOpen was changed to a number...
    if (disappearAfter && !timeoutId) {
      return {
        timeoutId: setTimeout(timeoutCallback, disappearAfter * 1000),
      };
    }
  })
  .onPropSet(
    "isOpen",
    (el) =>
      el.singletonName?.length && {
        emit: ["action-sheet-opened"],
        broadcast: ["action-sheet-opened", { detail: el }],
      }
  )
  .onPropUnset("isOpen", ({ timeoutId }) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    return {
      emit: ["action-sheet-closed"],
      timeoutId: null,
    };
  })
  .onPropChanged("singletonName", ({ singletonName, singletonCallback }) => ({
    toggleBroadcastListeners: [
      ["action-sheet-opened", singletonCallback, !!singletonName],
    ],
  }));
