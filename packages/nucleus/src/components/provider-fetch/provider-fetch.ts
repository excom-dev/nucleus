import { Nucleus } from "../../nucleus";
import { wrapFetchElement, deepMerge } from "../../common";

export const ProviderFetch = wrapFetchElement(
  Nucleus({
    tag: "provider-fetch",
    props: {
      // user-controlled
      action: "string",
      method: "string",
      isPaused: "boolean",
      fetchCacheControl: "string",
      fetchRedirect: "string",
      fetchCredentials: "string",
      cancelRequest: "effector",

      // exposed state
      isSuccess: "boolean",
      isLoading: "boolean",
      isError: "boolean",
      data: "object",

      // internal state
      fetchPromise: "object",
    },
  })
    .onPropChanged(
      ["action", "isPaused"],
      ({ action, isPaused }) =>
        action &&
        !isPaused && {
          emit: ["provider-fetch-trigger"],
        }
    )
    // structuring this element's event lifecycle like this
    // allows for firing the trigger event with fetch args
    // and catching the submit event and modifying the
    // identically-structured fetch args after their defaults
    // have already been built
    .onEvent("provider-fetch-trigger", async (e) => {
      const { currentTarget, detail } = e;
      e.stopPropagation();
      return {
        emit: [
          "provider-fetch-submit",
          {
            detail: [
              detail?.[0] || currentTarget.action,
              deepMerge(
                {
                  method: currentTarget.method ?? "GET",
                  headers: {
                    Accept: "application/json",
                    ...(currentTarget.fetchCacheControl && {
                      "Cache-Control": currentTarget.fetchCacheControl,
                    }),
                  },
                  ...(["follow", "error", "manual"].includes(
                    currentTarget.fetchRedirect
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
      };
    })
);
