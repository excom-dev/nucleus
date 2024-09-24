import { Nuke } from "../../nucleus";
import { headersToEntries } from "../../common";

export const DataFetcher = Nuke({
  tag: "data-fetcher",
  props: {
    // user-controlled
    action: "string",
    method: "string",
    nocache: "boolean",
    redirectBehavior: "string",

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
  .onPropSet(
    ["method", "action"],
    ({ method, action, loading, nocache }) =>
      method &&
      action &&
      !loading && {
        emit: [
          "data-fetcher-loading",
          {
            detail: {
              method: method ?? "GET",
              headers: {
                "Cache-Control": nocache ? "no-cache" : "default",
                Accept: "application/json",
              },
            },
            bubbles: true,
            composed: true,
            cancelable: true,
          },
        ],
      }
  )
  .onEventDefault("data-fetcher-loading", ({ detail }) => ({
    loading: true,
    success: false,
    error: false,
    fetchArgs: detail,
  }))
  .onPropSet(
    ["loading", "fetchArgs"],
    ({ loading, action, fetchArgs }) =>
      loading &&
      fetchArgs &&
      action && {
        responsePromise: fetch(action, {
          ...fetchArgs,
        }),
      }
  )
  .onPropSet(
    "responsePromise",
    async ({ redirectBehavior, responsePromise }) => {
      try {
        const response = await (responsePromise as Promise<Response>);
        if (redirectBehavior && response.redirected) {
          // TODO untested block, need max redirect count
          if (redirectBehavior === "fetch") {
            return {
              responsePromise: fetch(response.url),
            };
          } else if (redirectBehavior === "navigate") {
            window.location.href = response.url;
          }
        } else {
          return {
            emit: ["data-fetcher-response", { detail: response }],
          };
        }
      } catch (error) {
        return {
          emit: [
            "data-fetcher-error",
            { detail: { message: error.message, stack: error.stack } },
          ],
        };
      }
    }
  )
  .onEventDefault("data-fetcher-response", async ({ detail }) => {
    try {
      return {
        emit: [
          detail.status >= 400 ? "data-fetcher-error" : "data-fetcher-success",
          {
            detail: {
              bodyUsed: detail.bodyUsed,
              headers: headersToEntries(detail.headers),
              ok: detail.ok,
              redirected: detail.redirected,
              status: detail.status,
              statusText: detail.statusText,
              type: detail.type,
              url: detail.url,
              body: detail.headers
                .get("content-type")
                ?.includes("application/json")
                ? await detail.json()
                : await detail.text(),
            },
          },
        ],
      };
    } catch (error) {
      return {
        emit: [
          "data-fetcher-error",
          { detail: { message: error.message, stack: error.stack } },
        ],
      };
    }
  })
  .onEventDefault("data-fetcher-success", ({ detail }) => ({
    loading: false,
    success: true,
    error: false,
    data: detail,
  }))
  .onEventDefault("data-fetcher-error", ({ detail }) => ({
    loading: false,
    success: false,
    error: true,
    data: detail,
  }));
