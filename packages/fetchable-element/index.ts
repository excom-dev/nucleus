import { AbortableElement } from "@excom-dev/abortable-element";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import {
  bindParamsToString,
  deepMerge,
  deleteUndefined,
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

type FetchInit = {
  url: string;
  payload: unknown;
  requestInit: RequestInit;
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
      // this option forces a body
      hasBody: Boolean,
      apiUrl: {
        type: String,
        defaultValue: () => "",
      },
      apiMethod: {
        type: String,
        defaultValue: () => "GET",
      },
      // headers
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
      // fetch options
      fetchRedirect: {
        type: String,
        defaultValue: () => null,
      },
      fetchCredentials: {
        type: String,
        defaultValue: () => "include",
      },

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
    ): [string, RequestInit] => {
      const form = getFormElement();
      const fetchInit: FetchInit = deepMerge(
        // defaults (lowest priority)
        // custom element attributes
        {
          url: apiUrl,
          payload: {},
          requestInit: {
            method: apiMethod,
            headers: {
              Accept: headerAccept || undefined,
              "Content-Type": headerContentType || undefined,
              "Cache-Control": headerCacheControl || undefined,
            },
            credentials: fetchCredentials || undefined,
            redirect: fetchRedirect || undefined,
          },
        },
        // form data (medium priority)
        form &&
          deleteUndefined(
            {
              // pick attrs, not methods, since we want to ignore defaults (we have our own)
              url: form.getAttribute("action") || undefined,
              payload: formToJson(form),
              requestInit: {
                method: form.getAttribute("method") || undefined,
                headers: {
                  "Content-Type": form.getAttribute("enctype") || undefined,
                },
              },
            },
            { nested: true }
          ),
        // custom fetch args (highest priority)
        {
          ...(customFetchArgs?.[0] ? { url: customFetchArgs?.[0] } : {}),
          requestInit: customFetchArgs?.[1] || {},
        }
      );

      // ensure method is uppercase
      fetchInit.requestInit.method =
        fetchInit.requestInit.method!.toUpperCase();

      // check if req should have a body
      const _hasBody =
        hasBody ||
        ["POST", "PUT", "PATCH"].includes(fetchInit.requestInit.method || "");

      // merge search params into url
      const url = mergeSearchParamsIntoUrl(
        bindParamsToString(fetchInit.url, "param", attributes),
        _hasBody ? new URLSearchParams() : jsonToSearchParams(fetchInit.payload)
      );

      // if no body from args passed, build it from the payload
      if (!fetchInit.requestInit.body) {
        fetchInit.requestInit.body = fetchInit.payload as BodyInit;
      }

      if (!_hasBody) {
        delete fetchInit.requestInit.body;
        delete fetchInit.requestInit.headers!["Content-Type"];
      }

      return {
        // @ts-ignore TODO need to type `returns`
        returns: [
          url,
          deleteUndefined(fetchInit.requestInit, { nested: true }),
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
