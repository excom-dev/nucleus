import { Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";

export const ProviderLocalstorage = Nucleus({
  tag: "provider-localstorage",
  props: {
    // options
    keyName: String,
    // state
    data: Object,
    isSuccess: Boolean,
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
