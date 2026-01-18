import { CommonLogger } from "@excom-dev/common/logger";
import { AbortControllerBase } from "@excom-dev/element-base-abort-controller";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

type FetchResponse = {
  bodyUsed: boolean;
  headers: [string, string][];
  ok: boolean;
  redirected: boolean;
  status: number;
  statusText: string;
  type: ResponseType;
  url: string;
  body: unknown;
};

export const FetchElementBase = Nucleus.compose([
  AbortControllerBase,
  Nucleus({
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
      },
    },
    props: {
      // options
      fetchCacheControl: String,
      fetchRedirect: String,
      fetchCredentials: String,

      // public state
      isLoading: Boolean,
      isSuccess: Boolean,
      isError: Boolean,
      data: Object as unknown as ConstructorType<FetchResponse>,

      // internal state
      fetchPromise: Promise,
    },
  }),
])
  .defineMethods({
    setLoadingState: (
      { abortController },
      url: string,
      reqInit: RequestInit = {}
    ) => ({
      fetchPromise: doFetch(url, {
        signal: abortController.signal,
        ...reqInit,
        ...(reqInit.body ? { body: JSON.stringify(reqInit.body) } : {}),
      }),
      isLoading: true,
      isSuccess: false,
      isError: false,
    }),
    setCancelledState: ({ fetchPromise }) =>
      fetchPromise && [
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
    setSuccessState: (_, data: any) => [
      {
        fetchPromise: null,
        isLoading: false,
        isSuccess: true,
        isError: false,
        data,
      },
      { emit: ["success", { detail: data }] },
    ],
    setErrorState: ({ localName }, data: any) => {
      CommonLogger.error(`Element error: ${localName} - `, data);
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
  })
  .onEventDefault(
    "load",
    (_, { detail }) =>
      detail.length === 2 && [
        { cancelPromise: ["fetchPromise"] },
        {
          // TODO this was broken when calling cancelPromise in setLoadingState (old abortController). TBD architectural remedy.
          setLoadingState: [detail[0], detail[1]],
        },
      ]
  )
  .onPromiseCancelled("fetchPromise", () => ({
    setCancelledState: [],
  }))
  .onPromiseResolved("fetchPromise", (_, result) => ({
    setSuccessState: [result.fetchPromise],
  }))
  .onPromiseRejected("fetchPromise", (_, result) => ({
    setErrorState: [result.fetchPromise],
  }))
  .onDisconnected(() => ({
    setCancelledState: [],
  }));

async function doFetch(
  url: string,
  options: RequestInit
): Promise<FetchResponse | undefined> {
  let responseData;
  try {
    const response = await fetch(url, options);
    responseData = {
      bodyUsed: response.bodyUsed,
      headers: Array.from(response.headers.entries()),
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

