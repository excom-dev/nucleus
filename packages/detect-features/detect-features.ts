import { Nucleus } from "@excom-dev/nucleus";

export const DetectFeatures = Nucleus({
  tag: "detect-features",
  props: {
    // state
    fullSupport: DOMTokenList,
    partialSupport: DOMTokenList,
    noSupport: DOMTokenList,
    grantedPermissions: DOMTokenList,
  },
}).onConnected(
  // no point in running this logic if the component has already done it
  // in a previous connection
  ({ wasMounted }) =>
    !wasMounted && {
      // TODO needs to be implemented more accurately (full, partial, none)
      fullSupport: [
        "geolocation" in navigator ? "geolocation" : "",
        "vibrate" in navigator ? "vibrate" : "",
      ],
      noSupport: [
        "geolocation" in navigator ? "" : "geolocation",
        "vibrate" in navigator ? "" : "vibrate",
      ],
    },
);
