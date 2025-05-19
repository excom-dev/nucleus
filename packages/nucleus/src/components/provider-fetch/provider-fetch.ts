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
      eventsSubmit: "tokens",

      // exposed state
      isSuccess: "boolean",
      isLoading: "boolean",
      isError: "boolean",
      data: "object",

      // internal state
      fetchArgs: "object",
      responsePromise: "object",
    },
  })
    .onPropChanged(
      ["action", "isPaused"],
      ({ action, isPaused, isLoading }) =>
        action &&
        !isPaused &&
        !isLoading && {
          emit: [
            "provider-fetch-submit",
            {
              bubbles: true,
              composed: true,
              cancelable: true,
            },
          ],
        }
    )
    .onEventDefault("provider-fetch-submit", async ({ target, detail = {} }) => ({
      emit: [
        "provider-fetch-loading",
        {
          detail: deepMerge(
            {
              method: target.method ?? "GET",
              headers: {
                Accept: "application/json",
                ...(target.fetchCacheControl && {
                  "Cache-Control": target.fetchCacheControl,
                }),
              },
              ...(["follow", "error", "manual"].includes(
                target.fetchRedirect
              ) && {
                redirect: target.fetchRedirect,
              }),
              ...(target.fetchCredentials
                ? { credentials: target.fetchCredentials }
                : { credentials: "include" }),
            },
            detail || {}
          ),
          bubbles: true,
          composed: true,
        },
      ],
    }))
);
