import { CommonLogger } from "../logger";
import { AbortControllerBase } from "./abort-controller-base";

export const FetchElementBase = AbortControllerBase.extend({
  tag: "noop-tag",
  events: {
    load: {
      prefixWithTag: true,
    },
    success: {
      prefixWithTag: true,
    },
    error: {
      prefixWithTag: true,
    },
    trigger: {
      prefixWithTag: true,
    }
  },
  props: {
    fetchCacheControl: "string",
    fetchRedirect: "string",
    fetchCredentials: "string",
    abortRequest: "effector",

    // exposed state
    isLoading: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
    data: "object",

    // internal state
    fetchPromise: "promise",
    setLoadingState: "effector",
    setCancelledState: "effector",
    setSuccessState: "effector",
    setErrorState: "effector",
  },
})
  .onConstructed((element) => ({
    setLoadingState: (url: string, reqInit: RequestInit = {}) => [
      { cancelPromise: ["fetchPromise"] },
      {
        fetchPromise: doFetch(url, {
          signal: element.abortController.signal,
          ...reqInit,
          ...(reqInit.body ? { body: JSON.stringify(reqInit.body) } : {}),
        }),
        isLoading: true,
        isSuccess: false,
        isError: false,
      },
    ],
    setCancelledState: () => [
      {
        doAbort: [],
      },
      {
        fetchPromise: null,
        isLoading: false,
        isSuccess: false,
        isError: false,
      },
    ],
    setSuccessState: (data: any) => [
      {
        fetchPromise: null,
        isLoading: false,
        isSuccess: true,
        isError: false,
        data,
      },
      { emit: ["success", { detail: data }] },
    ],
    setErrorState: (data: any) => {
      CommonLogger.error(`Element error: ${element.localName} - `, data);
      return [
        {
          fetchPromise: null,
          isLoading: false,
          isSuccess: false,
          isError: true,
          data,
        },
        { emit: ["error", { detail: data }] },
      ];
    },
  }))
  .onEventDefault(
    "load",
    ({ detail }) =>
      detail.length === 2 && {
        setLoadingState: [detail[0], detail[1]],
      }
  )
  .onPromiseCancelled("fetchPromise", () => ({
    setCancelledState: [],
  }))
  .onPromiseResolved("fetchPromise", (_, { newValue }) => ({
    setSuccessState: [newValue],
  }))
  .onPromiseRejected("fetchPromise", (_, { newValue }) => ({
    setErrorState: [newValue],
  }))
  .onDisconnected(() => ({
    setCancelledState: [],
  }));

async function doFetch(url: string, options: RequestInit) {
  let responseData;
  try {
    const response = await fetch(url, options);
    responseData = {
      bodyUsed: response.bodyUsed,
      // @ts-ignore yes it does.
      headers: response.headers.entries().toArray(),
      ok: response.ok,
      redirected: response.redirected,
      status: response.status,
      statusText: response.statusText,
      type: response.type,
      url: response.url,
      body: response.headers.get("content-type")?.includes("application/json")
        ? await response.json()
        : await response.text(),
    };
    if (responseData.status >= 400) {
      throw new Error("Reponse error code: " + responseData.status);
    }
    return responseData;
  } catch (error) {
    if (error?.name !== "AbortError") {
      // if error response exists, set that as error data
      // if not, it's a programmatic error, and set as that
      const errorData = responseData || {
        message: error.message,
        stack: error.stack,
      };
      CommonLogger.error("Element error: ", error);
      throw errorData;
    } else {
      CommonLogger.debug("Fetch request was aborted");
    }
  }
}
