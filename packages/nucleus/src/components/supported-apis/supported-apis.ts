import { Nucleus } from "../../nucleus";

export const SupportedApis = Nucleus({
  tag: "supported-apis",
  props: {
    fullSupport: "tokens",
    partialSupport: "tokens",
    noSupport: "tokens",
    grantedPermissions: "tokens",
  },
}).onConnected(() => ({
  // TODO needs to be implemented more accurately (full, partial, none)
  fullSupport: [
    "geolocation" in navigator ? "geolocation" : "",
    "vibrate" in navigator ? "vibrate" : "",
  ],
  noSupport: [
    "geolocation" in navigator ? "" : "geolocation",
    "vibrate" in navigator ? "" : "vibrate",
  ],
}));
