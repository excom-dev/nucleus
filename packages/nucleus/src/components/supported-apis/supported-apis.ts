import { Nucleus } from "../../nucleus";

export const SupportedApis = Nucleus({
  tag: "supported-apis",
  props: {
    fullSupport: "tokens",
    partialSupport: "tokens",
    noSupport: "tokens",
    grantedPermissions: "tokens",
  },
}).onConnected(
  // no point in running this logic if the component has already done it
  // in a previous connection
  ({ didOnDisconnected }) =>
    !didOnDisconnected && {
      // TODO needs to be implemented more accurately (full, partial, none)
      fullSupport: [
        "geolocation" in navigator ? "geolocation" : "",
        "vibrate" in navigator ? "vibrate" : "",
      ],
      noSupport: [
        "geolocation" in navigator ? "" : "geolocation",
        "vibrate" in navigator ? "" : "vibrate",
      ],
    }
);
