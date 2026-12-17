import { KitLogger } from "@excom/kit-logger";
import {
  _jsonToSearchParams,
  _mergeSearchParamsIntoUrl,
} from "@excom/kit-utils";
import { ConstructorType, Neutron, TEvent, TokenList } from "@excom/neutron";
import {
  _formSendable,
  parseMessage,
  ProvidableAction,
  ProvidableElement,
} from "@excom/providable-element";

const TAG = "provider-sse";
const CLOSED = 2;
const DEFAULT_EVENT_NAMES = ["message"];

export interface ProviderSseProvision {
  /** The SSE `event:` name (`message` when the server names none). */
  type: string;
  /** The `data:` lines, `JSON.parse`d; text that is not JSON stays a string. */
  data: unknown;
  /** The server's `id:`, sent back as `Last-Event-ID` on a reconnect. */
  lastEventId: string;
}

export type ProviderSseOpenEvent = TEvent & {
  type: "provider-sse-open";
  detail: null;
};

export type ProviderSseMessageEvent = TEvent & {
  type: "provider-sse-message";
  detail: ProviderSseProvision;
};

export type ProviderSseErrorEvent = TEvent & {
  type: "provider-sse-error";
  /** `{ readyState }` for a connection failure; `{ message }` when `form-ref` matched no form. */
  detail: { readyState: number } | { message: string };
};

/** `readyState` → the two mutually exclusive state attributes; closed sets neither. */
const readyStates = (readyState: number) => ({
  isConnecting: readyState === 0,
  isOpen: readyState === 1,
});

/** Tracked listener args for `source`: status events + the message names. */
const wire = (source: EventSource, names: string[], handler: Function) =>
  ["open", "error", ...names].map(
    (type) => [type, handler, { target: source }] as [string, Function, object]
  );

/** `payload` as query params of `url`; `url` untouched without fields. */
const withParams = (url: string, payload: Record<string, unknown> | null) =>
  payload && Object.keys(payload).length
    ? _mergeSearchParamsIntoUrl(url, _jsonToSearchParams(payload))
    : url;

/** One received message → provision + event. */
const received = ({ type, data, lastEventId }: MessageEvent) => {
  const provision = { type, data: parseMessage(data), lastEventId };
  return { provision, emit: [`${TAG}-message`, { detail: provision }] };
};

/**
 * Server-Sent Events (`EventSource`) as HTML: live feeds, notifications,
 * progress, dashboards and LLM token streams pushed from the server. Give
 * it `source-url` and it connects; each message lands in `provision` for
 * Quark. The browser retries a dropped stream until it gives up; `--connect`
 * reopens it. To filter a feed or stream per search, put a `<form>` inside
 * and add `listen-for` (`change`, `submit`): its fields go along as query
 * params.
 *
 * @summary Server-Sent Events stream; the last message is `provision`.
 *
 * @example
 * <provider-sse source-url="/api/stream"></provider-sse>
 *
 * @command --connect - Opens the stream again (after `--close` / a fatal
 *   error), with its form. Does nothing while connecting / open.
 * @command --close - Closes the stream (`is-connecting` / `is-open` off).
 *   The browser stops reconnecting.
 *
 * @fires provider-sse-open - The stream is open (`is-open`, and
 *   `is-error` cleared).
 * @type ProviderSseOpenEvent
 * @fires provider-sse-message - A message named in `event-names`
 *   arrived. `detail` is the new `provision`.
 * @type ProviderSseMessageEvent
 * @fires provider-sse-error - The connection failed (`detail` is
 *   `{ readyState }`: `0` while the browser retries, `2` when it gave up),
 *   or `form-ref` matched no form (`{ message }`, nothing opened).
 * @type ProviderSseErrorEvent
 */
export const ProviderSse = Neutron.compose([
  ProvidableElement,
  Neutron({
    tag: "provider-sse",
    reflectDefaultProps: ["isMounted"],
    props: {
      // options
      /**
       * @option
       * Stream URL (`text/event-stream`). Setting / changing it (re)opens
       * the stream (with `lifecycle:connected`), keeping the last
       * `provision`; removing it closes the stream. Leave it unset to
       * connect later, e.g. after sign-in. The connect itself
       * carries no form fields: start it on the form's first choice
       * (`/api/prices?symbol=ACME`). A form's `action` beats it; a form's
       * `method` is ignored (a stream is a `GET`).
       * @values <url>
       */
      sourceUrl: String,
      /**
       * @option
       * Send cookies / credentials with a cross-origin stream (the server
       * needs CORS either way). Changing it reopens the stream (with
       * `lifecycle:connected`).
       */
      withCredentials: Boolean,
      /**
       * @option
       * SSE `event:` names to receive. Unnamed messages are `message`; list
       * your own (`price-update order-filled`) to receive named events.
       * Changing it re-listens on the open stream.
       * @default message
       */
      eventNames: {
        type: TokenList,
        defaultValue: () => [...DEFAULT_EVENT_NAMES],
      },
      // state
      /** @state Connecting, or reconnecting after a dropped stream. */
      isConnecting: Boolean,
      /**
       * @state
       * The stream is open. Closed (`--close`, no `source-url`, a fatal
       * error) is `is-mounted` without `is-connecting` / `is-open`;
       * `is-mounted` is off before it connects and after it is removed.
       */
      isOpen: Boolean,
      /**
       * @state
       * The connection failed, or `form-ref` matched no form. Cleared when
       * the stream (re)opens. With `is-connecting` the browser is retrying;
       * without it, it gave up (an HTTP error, a stopped service worker):
       * reopen with `--connect`.
       */
      isError: Boolean,
      /**
       * @provision
       * The last message: `{ type, data, lastEventId }`; `null` before the
       * first one. Not reflected as an attribute.
       * @type ProviderSseProvision
       */
      provision: Object as unknown as ConstructorType<ProviderSseProvision>,
      // private
      _source: Object as unknown as ConstructorType<EventSource>,
    },
  }),
])
  .defineMethods({
    // One listener for every type; `open` / `error` are the status events
    _handleEvent: (_, e: Event) => {
      if (e.type !== "open" && e.type !== "error") {
        return received(e as MessageEvent);
      }
      const { readyState } = e.target as EventSource;
      return e.type === "open"
        ? { ...readyStates(readyState), isError: false, emit: [`${TAG}-open`] }
        : {
            ...readyStates(readyState),
            isError: true,
            emit: [`${TAG}-error`, { detail: { readyState } }],
          };
    },
  })
  // Second `defineMethods` so `_handleEvent` is typed on the element here
  .defineMethods({
    // Replaces any open stream; listeners come off before the old one closes
    _open: (
      { withCredentials, eventNames, _source, _handleEvent },
      url: string
    ) => {
      _source?.close();
      const removeListeners = _source
        ? wire(_source, eventNames, _handleEvent)
        : [];
      try {
        // read at call time: tests and polyfills install it late
        const source = new globalThis.EventSource(url, {
          withCredentials,
        });
        return {
          removeListeners,
          addListeners: wire(source, eventNames, _handleEvent),
          _source: source,
          ...readyStates(source.readyState),
        };
      } catch (error) {
        // no `EventSource`, or an invalid URL
        KitLogger.error(TAG, error);
        return {
          removeListeners,
          _source: null,
          isError: true,
          ...readyStates(CLOSED),
        };
      }
    },
    _close: ({ eventNames, _source, _handleEvent }) => {
      _source?.close();
      return {
        removeListeners: _source ? wire(_source, eventNames, _handleEvent) : [],
        _source: null,
        ...readyStates(CLOSED),
      };
    },
  })
  .defineMethods({
    // SSE is a GET: a form's `action` and fields count, never its `method`
    _act: ({ sourceUrl }, action: ProvidableAction) => {
      const { form, submitter, payload } = action;
      if (!_formSendable(action)) return;
      const url =
        submitter?.getAttribute("formaction") ||
        form?.getAttribute("action") ||
        sourceUrl;
      return !!url && { _open: [withParams(url, payload)] };
    },
  })
  .onEffect(
    ["sourceUrl", "withCredentials"],
    ({ isMounted, sourceUrl }, previous) => [
      { _addressChanged: [previous] },
      isMounted &&
        !sourceUrl &&
        "sourceUrl" in previous &&
        !("isMounted" in previous) && { _close: [] },
    ]
  )
  .onPropChanged(
    "eventNames",
    ({ eventNames, _source, _handleEvent }, previous) =>
      !!_source && {
        // an absent attribute was the default; removing an unbound name is a no-op
        removeListeners: wire(
          _source,
          (previous.eventNames as string[] | null) ?? DEFAULT_EVENT_NAMES,
          _handleEvent
        ),
        addListeners: wire(_source, eventNames, _handleEvent),
      }
  )
  .onCommand(
    "--connect",
    ({ isConnecting, isOpen }, e) =>
      !isConnecting && !isOpen && { _runCommand: [e, null] }
  )
  .onCommand("--close", () => ({ _close: [] }))
  // A move keeps the stream (its tracked listeners move with the element);
  // a real removal closes it and `lifecycle:connected` reopens it.
  .onDisconnected(
    ({ isMoving, _source }) => !isMoving && !!_source && { _close: [] }
  );

// <provider-sse source-url="/api/stream"></provider-sse>
// <provider-sse source-url="/api/orders" event-names="created shipped"></provider-sse>
