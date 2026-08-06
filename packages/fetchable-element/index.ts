import { AbortableElement } from "@excom-dev/abortable-element";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import {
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

/**
 * Composition base that owns the request lifecycle for `fetch()`-backed
 * elements — building request args (attributes, a referenced `<form>`, or
 * a custom override), tracking loading / success / error state, and
 * canceling in-flight requests (via `AbortableElement`) when superseded or
 * disconnected. Not a registered element on its own (tag is intentionally
 * `noop-tag`) — compose it via `Nucleus.compose([FetchableElement, ...])`
 * and the consumer element inherits every attribute, state, and event
 * declared below. Concrete consumers include `<provider-fetch>`
 * (fetch-on-attribute-change), `<super-form>` (fetch-on-submit), and
 * `<web-authn>` (WebAuthn ceremonies that still round-trip to a server).
 *
 * Subclasses call `doFetch(url, requestInit)` — typically built via
 * `getFetchArgs(customFetchArgs?)`, which deep-merges (lowest → highest
 * priority) the element's own attributes, the `<form>` referenced by
 * `form-ref` (action/method/enctype/fields), and any custom args passed
 * in — to run the request and drive `is-loading` / `is-success` /
 * `is-error` / `data` automatically. A prior in-flight request is
 * canceled before a new one starts.
 *
 * @fires {tag}-loading - Dispatched immediately before the request is
 *   sent.
 * @fires {tag}-success - Dispatched when the request resolves
 *   successfully. `event.detail` is the parsed response (see `data`).
 * @fires {tag}-error - Dispatched when the request fails — non-2xx
 *   status, network error, or a thrown error. `event.detail` is the
 *   error payload (see `data`). Not dispatched for aborted requests.
 */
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
      /**
       * @option
       * CSS selector for a `<form>` to source the request from — its
       * `action` (URL), `method`, `enctype` (Content-Type), and field
       * values (as the JSON payload) all take priority over the
       * matching attributes below. Omit to build the request entirely
       * from attributes / custom `doFetch()` args.
       * @values <CSS Selector>
       */
      formRef: String,
      /**
       * @option
       * Force a request body even for methods that don't imply one
       * (`GET` / `HEAD`). Already implied for `POST` / `PUT` / `PATCH`.
       */
      hasBody: Boolean,
      /**
       * @option
       * Endpoint URL. When the request has no body, the JSON payload
       * (from `form-ref` or custom `doFetch()` args) is merged in as
       * query params instead.
       * @default ""
       */
      apiUrl: {
        type: String,
        defaultValue: () => "",
      },
      /**
       * @option
       * HTTP method. Always uppercased before the request is sent.
       * @default GET
       */
      apiMethod: {
        type: String,
        defaultValue: () => "GET",
      },
      // headers
      /**
       * @option
       * `Accept` request header.
       * @default application/json
       */
      headerAccept: {
        type: String,
        defaultValue: () => "application/json",
      },
      /**
       * @option
       * `Content-Type` request header. Dropped entirely when the
       * request has no body.
       * @default application/json
       */
      headerContentType: {
        type: String,
        defaultValue: () => "application/json",
      },
      /**
       * @option
       * `Cache-Control` request header. Unset by default (browser
       * default caching applies).
       */
      headerCacheControl: {
        type: String,
        defaultValue: () => null,
      },
      // fetch options
      /**
       * @option
       * `RequestInit.redirect` mode. Unset defers to the browser
       * default (`follow`).
       * @values follow | error | manual
       */
      fetchRedirect: {
        type: String,
        defaultValue: () => null,
      },
      /**
       * @option
       * `RequestInit.credentials` mode.
       * @default include
       * @values omit | same-origin | include
       */
      fetchCredentials: {
        type: String,
        defaultValue: () => "include",
      },

      // public state
      /**
       * @state
       * A request is currently in flight.
       */
      isLoading: Boolean,
      /**
       * @state
       * The most recent request resolved successfully. Mutually
       * exclusive with `is-error`.
       */
      isSuccess: Boolean,
      /**
       * @state
       * The most recent request failed (non-2xx status, network
       * error, or a thrown error other than `AbortError`). Fires with
       * the `error` event.
       */
      isError: Boolean,
      /**
       * @state
       * Response payload on success, or error payload on failure.
       * Success shape: `{ status, statusText, ok, headers, url,
       * redirected, bodyUsed, type, body }`. Failure shape is either
       * that same response shape (server responded with an error
       * status) or `{ message, stack }` (request never completed).
       */
      data: Object as unknown as ConstructorType<FetchResponse>,

      // internal state
      fetchPromise: Promise,
    },
  }),
])
  .defineMethods({
    doFetch: ({ fetchPromise }, fetchArgs: [string, RequestInit]) =>
      fetchArgs.length === 2 && [
        fetchPromise && { setCanceledState: [] },
        {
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
    setCanceledState: () => [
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
        fetchInit.url,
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
  .onPromiseResolved("fetchPromise", (_, result) => ({
    setSuccessState: [result.fetchPromise],
  }))
  .onPromiseRejected("fetchPromise", (_, result) => ({
    setErrorState: [result.fetchPromise],
  }))
  .onDisconnected(
    ({ fetchPromise, isMoving }) =>
      !isMoving &&
      fetchPromise && {
        setCanceledState: [],
      }
  );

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
