import { Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";

/**
 * Reads a JSON value out of `localStorage` under `key-name` into `data`.
 * Deliberately tiny and read-only: it re-reads whenever `key-name` is
 * set or changes, but never writes and never listens for the browser's
 * `storage` event — so it will *not* pick up changes made by another
 * tab, or by app code writing to the same key directly. If you need
 * live updates, toggle `key-name` yourself (e.g. off and back on) after
 * writing, or drop this in favor of a small custom element that also
 * listens for `storage`.
 */
export const ProviderLocalstorage = Nucleus({
  tag: "provider-localstorage",
  props: {
    // options
    /**
     * @option
     * `localStorage` key to read. Setting or changing it re-reads
     * immediately (parsed as JSON; `null` if absent or invalid).
     * @values <localStorage key>
     */
    keyName: String,
    // state
    /**
     * @state
     * `JSON.parse(localStorage.getItem(keyName))`, or `null` if the
     * key is absent.
     */
    data: Object,
    /**
     * @state
     * The read (parse) succeeded — including a legitimately absent key
     * (`data` is `null`, not an error).
     */
    isSuccess: Boolean,
    /**
     * @state
     * `JSON.parse` threw (the stored value isn't valid JSON).
     */
    isError: Boolean,
  },
}).onPropSet("keyName", ({ keyName }) => {
  try {
    return (
      keyName && {
        data: JSON.parse(localStorage.getItem(keyName) || "null"),
        isSuccess: true,
        isError: false,
      }
    );
  } catch (e) {
    UIKitLogger.error("provider-localstorage", e);
    return { isSuccess: false, isError: true };
  }
});

// <provider-localstorage key-name="results"></provider-localstorage>
