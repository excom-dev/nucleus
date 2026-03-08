import { AbortableElement } from "@excom-dev/abortable-element";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import {
  bindParamsToString,
  deepMerge,
  formToJson,
  jsonToSearchParams,
  mergeSearchParamsIntoUrl,
  selectOne,
} from "@excom-dev/uikit-utils";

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

export const FetchableElement = Nucleus.compose([
  AbortableElement,
  Nucleus({
    tag: "noop-tag",
    events: {
      loading: {
        prefixWithTag: true,
      },
      success: {
        prefixWithTag: true,
      },
      error: {
        prefixWithTag: true,
      },
    },
    props: {
      // options
      formRef: String,
      apiMethod: String,
      apiUrl: String,
      hasBody: Boolean,
      headerAccept: {
        type: String,
        defaultValue: () => "application/json",
      },
      headerContentType: {
        type: String,
        defaultValue: () => "application/json",
      },
      headerCacheControl: {
        type: String,
        defaultValue: () => null,
      },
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
    doFetch: (_, fetchArgs: [string, RequestInit]) =>
      fetchArgs.length === 2 && [
        { cancelPromise: ["fetchPromise"] },
        {
          // TODO this was broken when calling cancelPromise in setLoadingState (old abortController). TBD architectural remedy
          setLoadingState: [fetchArgs[0], fetchArgs[1]],
        },
      ],
    setLoadingState: (
      { abortController },
      url: string,
      reqInit: RequestInit = {}
    ) => ({
      fetchPromise: callFetch(url, {
        signal: abortController.signal,
        ...reqInit,
        ...(reqInit.body ? { body: JSON.stringify(reqInit.body) } : {}),
      }),
      isLoading: true,
      isSuccess: false,
      isError: false,
      emit: ["loading"],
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
      UIKitLogger.error(`Element error: ${localName} - `, data);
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
    getFormElement: (element) => ({
      returns: element.formRef
        ? element.formRef === ":scope form"
          ? // perf optimization: if default selector (:scope form), use querySelector instead of selectOne (which is global)
            // selectOne would still work regardless
            element.querySelector("form")
          : selectOne(element.formRef, { scope: element })
        : null,
    }),
    getFetchArgs: (
      {
        apiMethod,
        apiUrl,
        hasBody,
        attributes,
        headerAccept,
        headerContentType,
        headerCacheControl,
        fetchRedirect,
        fetchCredentials,
        // @ts-expect-error
        getFormElement,
      },
      customFetchArgs: [string, RequestInit]
    ) => {
      const form = getFormElement();
      const json = form ? formToJson(form) : {};
      // TODO: forms don't support anything but GET and POST methods, so temporarily changed
      // this to check attribute instead of prop, which will always be "get" or "post" if unrecognized
      const method = (
        customFetchArgs?.[1]?.method ||
        apiMethod ||
        form?.getAttribute("method") ||
        "get"
      ).toUpperCase();

      const _hasBody = hasBody || ["POST", "PUT", "PATCH"].includes(method);

      const _url = bindParamsToString(
        customFetchArgs?.[0] || apiUrl || form.action,
        "param",
        attributes
      );
      const url = mergeSearchParamsIntoUrl(
        _url,
        _hasBody ? new URLSearchParams() : jsonToSearchParams(json)
      );
      return {
        returns: [
          // TODO need to merge query params if there are existing ones
          url,
          deepMerge(
            {
              method,
              headers: {
                Accept: headerAccept,
                "Content-Type": _hasBody
                  ? headerContentType || undefined
                  : undefined,
                "Cache-Control": headerCacheControl || undefined,
              },
              credentials: fetchCredentials || "include",
              body: _hasBody ? json : undefined,
              redirect: fetchRedirect || undefined,
            },
            customFetchArgs?.[1] || {}
          ),
        ],
      };
    },
  })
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

async function callFetch(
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
      UIKitLogger.error("Element error: ", error);
      throw errorData;
    } else {
      UIKitLogger.debug("Fetch request was aborted");
    }
  }
}
