import { Nucleus } from "../../nucleus";

export const ProviderLocalstorage = Nucleus({
  tag: "provider-localstorage",
  props: {
    keyName: "string",
    data: "object",
    isSuccess: "boolean",
    isError: "boolean",
  },
}).onPropSet(["keyName", "didOnConnected"], ({ keyName, didOnConnected }) => {
  try {
    return (
      keyName &&
      didOnConnected && {
        data: JSON.parse(localStorage.getItem(keyName)),
        isSuccess: true,
        isError: false,
      }
    );
  } catch (e) {
    console.error(e);
    return { isSuccess: false, isError: true };
  }
});

// <provider-localstorage key-name="results"></provider-localstorage>
