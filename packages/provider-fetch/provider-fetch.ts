import { FetchableElement } from "@excom/fetchable-element";
import { KitLogger } from "@excom/kit-logger";
import { Neutron, TEvent } from "@excom/neutron";
import {
  _formSendable,
  ProvidableAction,
  ProvidableElement,
} from "@excom/providable-element";

export type FetchArgs = [url: string, requestInit: RequestInit];

export type ProviderFetchSubmitEvent = TEvent & {
  type: "provider-fetch-submit";
  detail: FetchArgs;
};

const VERBS = ["get", "post", "put", "patch", "delete"];

/**
 * Zero-JS `fetch()`. Give it `api-url` and it loads the data as soon as it
 * is on the page, ready for Quark to render. To send a form, put the
 * `<form>` inside and add `listen-for="submit"`; `listen-for="input"`
 * makes a live search, and any button re-fetches with `--fetch`.
 *
 * All request-building attributes (`api-method`, headers, …) and lifecycle
 * state (`is-loading` / `is-success` / `is-error` / `provision`) are
 * inherited from `FetchableElement` — see that package's docs for the full
 * attribute list.
 *
 * @fires provider-fetch-submit - Internal — dispatched whenever a fetch is
 *   about to run. `event.detail` is the `[url, requestInit]` tuple built by
 *   `getFetchArgs()`; a listener may edit it (`detail[1].body`). Cancelable;
 *   default action calls `doFetch()`, which aborts a request still in flight (latest
 *   wins).
 * @type ProviderFetchSubmitEvent
 * @command --fetch - Re-runs the request with the configured method, even
 *   while `is-paused`. Sends its form. A command button inside the form
 *   acts as its submitter: its `formaction` / `formmethod` count, its
 *   `name` / `value` do not.
 * @command --get - Sends with `GET`, whatever the form / `api-method` say.
 * @command --post - Sends with `POST`.
 * @command --put - Sends with `PUT`.
 * @command --patch - Sends with `PATCH`.
 * @command --delete - Sends with `DELETE`.
 * @default-action provider-fetch-submit - Calls `doFetch([url,
 *   requestInit])` with the event's detail.
 *
 * @example
 * <provider-fetch listen-for="submit">
 *   <form action="/api/todos" method="post">
 *     <input name="title" required>
 *     <button>Add</button>
 *   </form>
 * </provider-fetch>
 */
export const ProviderFetch = Neutron.compose([
  FetchableElement,
  ProvidableElement,
  Neutron({
    tag: "provider-fetch",
    props: {
      /**
       * @option
       * Pause automatic fetches (connect, `api-url` changes). Events and
       * commands still fetch. Unpausing fetches.
       */
      isPaused: Boolean,
      /**
       * @option
       * The `<form>`(s) to send instead of the direct-child one, by CSS
       * selector (`#checkout`), anywhere in the page: for a form that sits
       * elsewhere, or inside a wrapper such as `<super-form>`. The form's
       * `action` (URL), `method`, `enctype` and fields beat the matching
       * attributes. Sent on a `listen-for` event or a command, not on
       * connect; no match then: nothing sent, `is-error`. Without any form,
       * the request is built from attributes alone.
       *
       * Fields go as JSON. File uploads: `enctype="multipart/form-data"`
       * sends `FormData`, files included (the browser sets `Content-Type`);
       * `application/x-www-form-urlencoded` sends the text fields
       * URL-encoded. A submit button's `formenctype` wins. A `GET` puts the
       * fields in the query string, files not sent. A body a
       * `provider-fetch-submit` listener swaps in beats the form's. No
       * upload progress (`fetch` has none).
       * @values <CSS Selector>
       */
      formRef: String,
      /**
       * @option
       * Endpoint URL; its form's `action` beats it. Setting / changing it
       * fetches (with `lifecycle:connected`). A request without a body
       * (`GET`, `DELETE`) carries its form's fields as query params.
       * @default ""
       */
      apiUrl: {
        type: String,
        defaultValue: () => "",
      },
    },
  }),
])
  .defineMethods({
    // a missing `form-ref` form is a failed request: latest wins, `provision` holds the error
    _formMissing: ({ fetchPromise }, message: string) => [
      fetchPromise && { setCanceledState: [] },
      { _setError: [{ message }] },
    ],
    _act: (
      { isPaused, apiUrl, localName, getFetchArgs },
      action: ProvidableAction
    ) => {
      const { trigger, verb, form, submitter, payload } = action;
      if (trigger === "lifecycle" && isPaused) return;
      const hasUrl =
        apiUrl ||
        submitter?.getAttribute("formaction") ||
        form?.getAttribute("action");
      if (!hasUrl) {
        if (trigger !== "lifecycle") {
          KitLogger.warn(
            `<${localName}> has no URL: set api-url / a form action`
          );
        }
        return;
      }
      if (!_formSendable(action)) return;
      return {
        emit: [
          "provider-fetch-submit",
          {
            detail: getFetchArgs([undefined, verb ? { method: verb } : {}], {
              form,
              submitter,
              payload,
            }),
          },
        ],
      };
    },
  })
  .onEffect(["apiUrl", "isPaused"], (_, previous) => ({
    _addressChanged: [previous],
  }))
  .onCommand("--fetch", (_, e) => ({ _runCommand: [e, null] }))
  .onCommand(
    VERBS.map((verb) => `--${verb}`),
    (_, e) => ({ _runCommand: [e, e.command.slice(2)] })
  )
  .onEventDefault("provider-fetch-submit", (_, { detail }) => ({
    doFetch: [detail],
  }));
