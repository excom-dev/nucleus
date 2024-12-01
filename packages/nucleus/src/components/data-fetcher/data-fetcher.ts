import { Nucleus } from "../../nucleus";
import { wrapFetchElement, deepMerge } from "../../common";

export const DataFetcher = wrapFetchElement(
  Nucleus({
    tag: "data-fetcher",
    props: {
      // user-controlled
      action: "string",
      method: "string",
      isPaused: "boolean",
      fetchCacheControl: "string",
      fetchRedirect: "string",
      fetchCredentials: "string",
      navigateSuccess: "string",
      navigateError: "string",
      eventsSubmit: "tokens",

      // exposed state
      success: "boolean",
      loading: "boolean",
      error: "boolean",
      data: "object",

      // internal state
      fetchArgs: "object",
      responsePromise: "object",
    },
  })
    .onPropChanged(
      ["action", "isPaused"],
      ({ action, isPaused, loading }) =>
        action &&
        !isPaused &&
        !loading && {
          emit: [
            "data-fetcher-submit",
            {
              bubbles: true,
              composed: true,
              cancelable: true,
            },
          ],
        }
    )
    .onEventDefault("data-fetcher-submit", async ({ target, detail = {} }) => ({
      emit: [
        "data-fetcher-loading",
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
