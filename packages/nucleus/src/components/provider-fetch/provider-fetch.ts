import { bindParamsToString, deepMerge } from "../../common";
import { FetchElementBase } from "../../common/element-bases/fetch-element-base";

export const ProviderFetch = FetchElementBase.extend({
  tag: "provider-fetch",
  props: {
    // user-controlled
    apiUrl: "string",
    apiMethod: "string",
    isPaused: "boolean",
  },
})
  .onPropChanged(
    ["apiUrl", "isPaused"],
    ({ apiUrl, isPaused }) =>
      apiUrl &&
      !isPaused && {
        emit: ["provider-fetch-trigger"],
      }
  )
  // structuring this element's event lifecycle like this
  // allows for firing the trigger event with fetch args
  // and catching the load event and modifying the
  // identically-structured fetch args after their defaults
  // have already been built
  .onEvent("provider-fetch-trigger", async (e) => {
    e.stopPropagation();
    const { currentTarget, detail } = e;
    const url = detail?.[0] || currentTarget.apiUrl;
    return (
      url && {
        emit: [
          "provider-fetch-load",
          {
            detail: [
              bindParamsToString(url, "param", currentTarget.attributes),
              deepMerge(
                {
                  method: (currentTarget.apiMethod ?? "GET").toUpperCase(),
                  headers: {
                    Accept: "application/json",
                    ...(currentTarget.fetchCacheControl && {
                      "Cache-Control": currentTarget.fetchCacheControl,
                    }),
                  },
                  ...(["follow", "error", "manual"].includes(
                    currentTarget.fetchRedirect as string
                  ) && {
                    redirect: currentTarget.fetchRedirect,
                  }),
                  ...(currentTarget.fetchCredentials
                    ? { credentials: currentTarget.fetchCredentials }
                    : { credentials: "include" }),
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      }
    );
  });
