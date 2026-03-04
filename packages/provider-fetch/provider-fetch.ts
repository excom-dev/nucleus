import { FetchableElement } from "@excom-dev/fetchable-element";
import { Nucleus } from "@excom-dev/nucleus";

export const ProviderFetch = Nucleus.compose([
  FetchableElement,
  Nucleus({
    tag: "provider-fetch",
    props: {
      // options
      isPaused: Boolean,
    },
  }),
])
  .onPropChanged(
    ["apiUrl", "isPaused"],
    ({ apiUrl, isPaused, getFetchArgs }) =>
      apiUrl &&
      !isPaused && {
        emit: ["provider-fetch-submit", { detail: [getFetchArgs()] }],
      }
  )
  .onEvent("provider-fetch-trigger", ({ getFetchArgs }, e) => {
    // stop propagation of this event to prevent any parent elements from submitting
    e.stopPropagation();
    return {
      emit: ["provider-fetch-submit", { detail: [getFetchArgs(e.detail)] }],
    };
  })
  .onEventDefault("provider-fetch-submit", (_, { detail }) => ({
    doFetch: [detail[0], detail[1]],
  }));
