import { AbortableElement } from "@excom/abortable-element";
import { KitLogger } from "@excom/kit-logger";
import {
  _deepMerge,
  _deleteUndefined,
  _isPojo,
  _jsonToSearchParams,
  _mergeSearchParamsIntoUrl,
  _tc,
  fetchRecord,
  formToJson,
  selectOne,
} from "@excom/kit-utils";
import { LoadableElement } from "@excom/loadable-element";
import { ConstructorType, Neutron, TEvent } from "@excom/neutron";

export type FetchResponse = {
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
 * The form layer of `getFetchArgs`, when the caller already knows it (a
 * provider's trigger). `form: null`: no form layer.
 */
export type FetchFrom = {
  form: HTMLFormElement | null;
  /** Submit button / command invoker: its `form*` attributes override the form's. */
  submitter?: HTMLElement | null;
  /**
   * Precomputed `formToJson(form, submitter)`: the JSON body / query params.
   * A `multipart/form-data` / URL-encoded form body is read from the form.
   */
  payload?: Record<string, unknown> | null;
};

/**
 * Form encodings sent as the browser encodes them (key: effective
 * `enctype`). Any other form is sent as JSON.
 */
const FORM_BODIES = new Map<string, (data: FormData) => BodyInit>([
  ["multipart/form-data", (data) => data],
  // files dropped: only string fields
  [
    "application/x-www-form-urlencoded",
    (data) =>
      new URLSearchParams(
        [...data].filter(
          (entry): entry is [string, string] => typeof entry[1] === "string"
        )
      ),
  ],
]);

export type FetchError = FetchResponse | { message: string; stack?: string };

export type FetchableLoadingEvent = TEvent & {
  type: "{tag}-loading";
  detail: void;
};

export type FetchableSuccessEvent = TEvent & {
  type: "{tag}-success";
  detail: FetchResponse;
};

export type FetchableErrorEvent = TEvent & {
  type: "{tag}-error";
  detail: FetchError;
};

/**
 * Composition base that owns the request lifecycle for `fetch()`-backed
 * elements — building request args (attributes, a referenced `<form>`, or
 * a custom override), tracking loading / success / error state (through
 * `LoadableElement`), and canceling in-flight requests (via
 * `AbortableElement`) when superseded or disconnected. Not a registered element on its own (tag is intentionally
 * `noop-tag`) — compose it via `Neutron.compose([FetchableElement, ...])`
 * and the consumer element inherits every attribute, state, and event
 * declared below. Concrete consumers include `<provider-fetch>` (fetch on
 * connect / submit / any event) and `<web-authn>` (WebAuthn ceremonies that
 * still round-trip to a server).
 *
 * Subclasses call `doFetch([url, requestInit])` — typically built via
 * `getFetchArgs(customFetchArgs?, from?)`, which deep-merges (lowest →
 * highest priority) the element's own attributes, a `<form>`
 * (action/method/enctype/fields; `from.form`, else the `form-ref` match),
 * and any custom args passed in — to run the request and drive `is-loading` / `is-success` /
 * `is-error` / `provision` automatically. A prior in-flight request is
 * canceled before a new one starts.
 *
 * @fires {tag}-loading - Dispatched immediately before the request is
 *   sent.
 * @type FetchableLoadingEvent
 * @fires {tag}-success - Dispatched when the request resolves
 *   successfully. `event.detail` is the parsed response (see `provision`).
 * @type FetchableSuccessEvent
 * @fires {tag}-error - Dispatched when the request fails — status 400
 *   or above, network error, or a thrown error. `event.detail` is the
 *   error payload (see `provision`). Not dispatched for aborted requests.
 * @type FetchableErrorEvent
 */
export const FetchableElement = Neutron.compose([
  AbortableElement,
  LoadableElement,
  Neutron({
    tag: "noop-tag",
    /* `provision` and the loading / success / error events come from
       LoadableElement. Props below are redeclared only to document the
       request-specific meaning. */
    props: {
      // options
      /**
       * @option
       * CSS selector for a `<form>` to source the request from — its
       * `action` (URL), `method`, `enctype` (Content-Type), and field
       * values (as the JSON payload) all take priority over the
       * matching attributes below. Omit to build the request entirely
       * from attributes / custom `doFetch()` args.
       *
       * File uploads: `enctype="multipart/form-data"` sends the form's
       * `FormData`, files included (the browser sets `Content-Type`);
       * `application/x-www-form-urlencoded` sends its text fields
       * URL-encoded. A submit button's `formenctype` wins. A `GET` puts
       * the fields in the query string, files not sent. A `body` in custom
       * `doFetch()` args, or one a listener swaps in, beats the form's.
       * No upload progress (`fetch` has none).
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
       * request has no body, or its body is `FormData` (a multipart form).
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
       * `RequestInit.credentials` mode. The default is the native
       * `fetch` one: a same-origin request still sends cookies, a
       * cross-origin request sends none. A cross-origin API that needs
       * cookies sets `include` (the server must then name the origin in
       * `Access-Control-Allow-Origin`: `include` is blocked by a server
       * answering `*`). `omit` never sends cookies, even same-origin.
       * @default same-origin
       * @values omit | same-origin | include
       */
      fetchCredentials: {
        type: String,
        defaultValue: () => "same-origin",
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
       * exclusive with `is-loading` and `is-error`.
       */
      isSuccess: Boolean,
      /**
       * @state
       * The most recent request failed (status 400 or above, network
       * error, or a thrown error other than `AbortError`). Fires with
       * the `error` event.
       */
      isError: Boolean,
      /**
       * @provision
       * Response payload on success, or error payload on failure.
       * Success shape: `{ status, statusText, ok, headers, url,
       * redirected, bodyUsed, type, body }`. Failure shape is either
       * that same response shape (server responded with an error
       * status) or `{ message, stack }` (request never completed).
       * Not reflected as an attribute.
       * @type FetchResponse
       */
      provision: Object as unknown as ConstructorType<FetchResponse>,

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
    ) => [
      {
        fetchPromise: callFetch(url, {
          signal: abortController.signal,
          ...reqInit,
          // plain objects / arrays as JSON; a `BodyInit` (`FormData`, string, …) as is
          ...(_isPojo(reqInit.body) || Array.isArray(reqInit.body)
            ? { body: JSON.stringify(reqInit.body) }
            : {}),
        }),
      },
      { _setLoading: [] },
    ],
    setCanceledState: () => [
      {
        doAbort: [],
      },
      { fetchPromise: null },
      { _resetLoadState: [] },
    ],
    setSuccessState: (_, provision: any) => [
      { fetchPromise: null },
      { _setSuccess: [provision] },
    ],
    setErrorState: ({ localName }, provision: any) => {
      // an error status is an answer (e.g. a 422), not a crash
      KitLogger[provision?.status ? "warn" : "error"](
        `${localName}: request failed`,
        provision
      );
      return [{ fetchPromise: null }, { _setError: [provision] }];
    },
    getFormElement: (element) => ({
      returns: element.formRef
        ? element.formRef === ":scope form"
          ? // Default `:scope form`: `querySelector` is cheaper than global `selectOne`
            // (`selectOne` would still work)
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
      customFetchArgs?: [url?: string, init?: RequestInit],
      from?: FetchFrom
    ): [string, RequestInit] => {
      const form: HTMLFormElement | null = from ? from.form : getFormElement();
      const submitter = from?.submitter ?? null;
      // Attrs, not properties: ignore the form's defaults (we have our own).
      // A submitter's `formaction` / `formmethod` / `formenctype` win, as natively.
      const formAttr = (name: string) =>
        submitter?.getAttribute(`form${name}`) ||
        form!.getAttribute(name) ||
        undefined;
      // layers are partial `FetchInit`s
      const fetchInit = _deepMerge<Record<string, any>>(
        // Defaults (lowest priority): the element's own attributes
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
        // Form data (medium priority)
        form &&
          _deleteUndefined(
            {
              url: formAttr("action"),
              payload: from?.payload ?? formToJson(form, submitter),
              requestInit: {
                method: formAttr("method"),
                headers: { "Content-Type": formAttr("enctype") },
              },
            },
            { nested: true }
          ),
        // Custom fetch args (highest priority)
        {
          ...(customFetchArgs?.[0] ? { url: customFetchArgs?.[0] } : {}),
          requestInit: customFetchArgs?.[1] || {},
        }
      ) as FetchInit;

      // Uppercase the method
      fetchInit.requestInit.method =
        fetchInit.requestInit.method!.toUpperCase();

      // Does this request have a body?
      const _hasBody =
        hasBody ||
        ["POST", "PUT", "PATCH"].includes(fetchInit.requestInit.method || "");

      // Merge search params into the URL
      const url = _mergeSearchParamsIntoUrl(
        fetchInit.url,
        _hasBody
          ? new URLSearchParams()
          : _jsonToSearchParams(fetchInit.payload)
      );

      const headers = fetchInit.requestInit.headers as Record<string, string>;
      const encode =
        form &&
        _hasBody &&
        FORM_BODIES.get(String(headers?.["Content-Type"]).toLowerCase());

      // No body in args: build it from the form (multipart / URL-encoded) or payload
      if (!fetchInit.requestInit.body) {
        fetchInit.requestInit.body = encode
          ? // `FormData` throws for a submitter that is not a submit button of `form`
            encode(
              _tc(() => new FormData(form!, submitter)) ?? new FormData(form!)
            )
          : (fetchInit.payload as BodyInit);
      }

      // `FormData`: the browser sets `Content-Type`, with its boundary
      if (fetchInit.requestInit.body instanceof FormData) {
        delete headers?.["Content-Type"];
      }

      if (!_hasBody) {
        delete fetchInit.requestInit.body;
        delete fetchInit.requestInit.headers!["Content-Type"];
      }

      return {
        // @ts-ignore TODO need to type `returns`
        returns: [
          url,
          _deleteUndefined(fetchInit.requestInit, { nested: true }),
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

/**
 * Rejects with the response on an error status, or `{ message, stack }` on a
 * network / parse failure. Resolves `undefined` on abort. `setErrorState`
 * logs the failure, once.
 */
async function callFetch(
  url: string,
  options: RequestInit
): Promise<FetchResponse | undefined> {
  let responseData: FetchResponse;
  try {
    const record = await fetchRecord(url, options);
    responseData = {
      // the provision always took this flag before reading the body: false
      bodyUsed: false,
      headers: record.headers,
      ok: record.ok,
      redirected: record.redirected,
      status: record.status,
      statusText: record.statusText,
      type: record.type,
      url: record.url,
      body: new Headers(record.headers)
        .get("content-type")
        ?.includes("application/json")
        ? JSON.parse(record.body)
        : record.body,
    };
  } catch (error) {
    if (error?.name === "AbortError") {
      KitLogger.debug("Fetch request was aborted");
      return;
    }
    throw { message: error.message, stack: error.stack };
  }
  if (responseData.status >= 400) throw responseData;
  return responseData;
}
