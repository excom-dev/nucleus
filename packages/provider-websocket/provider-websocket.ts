import { KitLogger } from "@excom/kit-logger";
import { ConstructorType, Neutron, TEvent, TokenList } from "@excom/neutron";
import {
  _formSendable,
  parseMessage,
  ProvidableAction,
  ProvidableElement,
} from "@excom/providable-element";

const TAG = "provider-websocket";
const CLOSED = 3;
const SOCKET_EVENTS = ["open", "message", "error", "close"];
/** Pool events: the socket's, plus `connecting` when the pool (re)opens it. */
const POOL_EVENTS = ["connecting", ...SOCKET_EVENTS];

export interface ProviderWebsocketProvision {
  type: "message";
  /** The frame: text `JSON.parse`d (text that is not JSON stays a string), else `Blob` / `ArrayBuffer`. */
  data: unknown;
}

export type ProviderWebsocketOpenEvent = TEvent & {
  type: "provider-websocket-open";
  detail: null;
};

export type ProviderWebsocketMessageEvent = TEvent & {
  type: "provider-websocket-message";
  detail: ProviderWebsocketProvision;
};

export type ProviderWebsocketErrorEvent = TEvent & {
  type: "provider-websocket-error";
  /** `{ readyState }` for a connection / send failure; `{ message }` when `form-ref` matched no form. */
  detail: { readyState: number } | { message: string };
};

export type ProviderWebsocketCloseEvent = TEvent & {
  type: "provider-websocket-close";
  detail: { code: number; reason: string; wasClean: boolean };
};

/**
 * One socket shared by every instance on the same URL + protocols. It
 * re-dispatches the socket's events; members are tokens, never elements.
 */
class PoolEntry extends EventTarget {
  socket: WebSocket | null = null;
  isError = false;
  /** member token → its `reconnect-delay-ms` (`null`: none) */
  members = new Map<object, number | null>();
  timer: ReturnType<typeof setTimeout> | undefined;
  warned = false;
  constructor(
    readonly key: string,
    readonly url: string,
    readonly protocols: string[]
  ) {
    super();
  }
  get readyState() {
    return this.socket?.readyState ?? CLOSED;
  }
  /** The first member's delay that has one. */
  get delay() {
    return [...this.members.values()].find((delay) => delay != null) ?? null;
  }
  // the socket's listener
  handleEvent(e: Event) {
    if (e.type === "open") this.isError = false;
    if (e.type === "error") this.isError = true;
    if (e.type === "close") {
      detach(this);
      const { delay } = this;
      if (delay != null) this.timer = setTimeout(() => open(this), delay);
    }
    this.dispatchEvent(copyEvent(e));
  }
}

/** URL + protocols → entry. Module-wide: instances share connections. */
const pool = new Map<string, PoolEntry>();

/** A dispatched event cannot be dispatched again. */
const copyEvent = (e: Event) => {
  if (e.type === "message") {
    return new MessageEvent("message", { data: (e as MessageEvent).data });
  }
  if (e.type !== "close") return new Event(e.type);
  const { code, reason, wasClean } = e as CloseEvent;
  return new CloseEvent("close", { code, reason, wasClean });
};

/** Listeners come off before a close, so it is never mistaken for a drop. */
const detach = (entry: PoolEntry) => {
  SOCKET_EVENTS.forEach((type) =>
    entry.socket?.removeEventListener(type, entry)
  );
  entry.socket = null;
};

function open(entry: PoolEntry) {
  clearTimeout(entry.timer);
  try {
    // read at call time: tests and polyfills install it late
    const socket = new globalThis.WebSocket(entry.url, entry.protocols);
    SOCKET_EVENTS.forEach((type) => socket.addEventListener(type, entry));
    entry.socket = socket;
  } catch (error) {
    // no `WebSocket`, or an invalid URL
    KitLogger.error(TAG, error);
    entry.isError = true;
  }
  entry.dispatchEvent(new Event("connecting"));
}

/** Warns once per entry when a member asks for another reconnect delay. */
const checkDelay = (entry: PoolEntry, delay: number | null) => {
  if (delay == null || delay === entry.delay || entry.warned) return;
  entry.warned = true;
  KitLogger.warn(
    TAG,
    `reconnect-delay-ms ${delay} ignored: the shared socket to ${entry.url} uses ${entry.delay}`
  );
};

const join = (
  url: string,
  protocols: string[],
  member: object,
  delay: number | null
) => {
  const key = JSON.stringify([url, protocols]);
  const entry = pool.get(key) ?? new PoolEntry(key, url, protocols);
  pool.set(key, entry);
  entry.members.set(member, delay);
  checkDelay(entry, delay);
  if (!entry.socket) open(entry);
  return entry;
};

/** The last member out closes the socket and cancels its reconnect. */
const leave = (entry: PoolEntry, member: object) => {
  entry.members.delete(member);
  // no delay left: a pending reconnect is off
  if (entry.delay == null) clearTimeout(entry.timer);
  if (entry.members.size) return;
  clearTimeout(entry.timer);
  const { socket } = entry;
  detach(entry);
  socket?.close();
  if (pool.get(entry.key) === entry) pool.delete(entry.key);
};

const setDelay = (entry: PoolEntry, member: object, delay: number | null) => {
  if (!entry.members.has(member)) return;
  entry.members.set(member, delay);
  checkDelay(entry, delay);
  if (entry.delay == null) clearTimeout(entry.timer);
};

/** `readyState` → the two mutually exclusive state attributes; closing / closed sets neither. */
const readyStates = (readyState: number) => ({
  isConnecting: readyState === 0,
  isOpen: readyState === 1,
});

/** Tracked listener args for every pool event. */
const wire = (entry: PoolEntry, handler: Function) =>
  POOL_EVENTS.map(
    (type) => [type, handler, { target: entry }] as [string, Function, object]
  );

/** One received frame → provision + event. */
const received = ({ data }: MessageEvent) => {
  const provision: ProviderWebsocketProvision = {
    type: "message",
    data: parseMessage(data),
  };
  return { provision, emit: [`${TAG}-message`, { detail: provision }] };
};

/** Methods as the element exposes them; typed up front so they can reach each other. */
interface Methods {
  _join: () => void;
  _leave: () => void;
  _handleEvent: (e: Event) => void;
}

/**
 * A WebSocket as HTML: chat, live collaboration, multiplayer, tickers and
 * any two-way realtime feed. Give it `socket-url` and it connects; each
 * received message lands in `provision` for Quark. To send messages, put a
 * `<form>` inside and add `listen-for="submit"`: the form goes out as
 * JSON. Instances on the same `socket-url` share one connection, so a
 * sending form here and a live feed there use one socket.
 *
 * @summary WebSocket connection; the last message is `provision`, forms send JSON.
 *
 * @example
 * <provider-websocket socket-url="wss://example.com/chat" listen-for="submit" reconnect-delay-ms="2000">
 *   <form><input name="text"><button>Send</button></form>
 * </provider-websocket>
 *
 * @command --connect - Joins the socket again (after `--close` / a drop).
 *   Does nothing while connecting / open.
 * @command --close - Leaves the socket (`is-open` off); it closes, cancelling
 *   a pending reconnect, once no instance uses it. Fires no
 *   `provider-websocket-close`.
 * @command --send - Sends its form as JSON, typed (numbers, booleans,
 *   lists, nested names); a named submit button adds its `name` / `value`,
 *   and the form's `action` / `method` are ignored. With several forms,
 *   the one the invoker is in, else the first. Without a form: logs a
 *   warning, sends nothing. While the socket is not open: sends nothing,
 *   sets `is-error`, fires `provider-websocket-error`.
 *
 * @fires provider-websocket-open - The socket is open (`is-open`, and
 *   `is-error` cleared).
 * @type ProviderWebsocketOpenEvent
 * @fires provider-websocket-message - A message arrived (not with
 *   `ignore-messages`). `detail` is the new `provision`.
 * @type ProviderWebsocketMessageEvent
 * @fires provider-websocket-error - The connection failed / a send found
 *   the socket not open (`{ readyState }`), or `form-ref` matched no form
 *   when a send fired (`{ message }`).
 * @type ProviderWebsocketErrorEvent
 * @fires provider-websocket-close - The server / network closed the socket.
 *   `detail` is `{ code, reason, wasClean }`.
 * @type ProviderWebsocketCloseEvent
 */
export const ProviderWebsocket = Neutron.compose([
  ProvidableElement,
  Neutron({
    tag: "provider-websocket",
    reflectDefaultProps: ["isMounted"],
    props: {
      // options
      /**
       * @option
       * Socket URL (`wss://…`; `ws://` only for local development). Setting
       * / changing it (re)connects, keeping the last `provision`; removing
       * it leaves the socket.
       * @values <url>
       */
      socketUrl: String,
      /**
       * @option
       * Subprotocols offered to the server (`graphql-ws`, `mqtt`). Changing
       * it reconnects. Instances share a connection when both `socket-url`
       * and these match.
       */
      socketProtocols: TokenList,
      /**
       * @option
       * Auto-reconnect: after the server / network closes the socket, open
       * it again after this many milliseconds. A fixed delay, no backoff.
       * Unset: never reconnect; removing it cancels a pending reconnect. On
       * a shared socket the first instance's delay wins.
       */
      reconnectDelayMs: Number,
      /**
       * @option
       * Send only: never set `provision` nor fire
       * `provider-websocket-message`. For a form that posts to a socket
       * another instance listens to.
       */
      ignoreMessages: Boolean,
      /**
       * @option
       * What sends its form, space-separated: `submit`, `change` (send on
       * every change), any event. To send a form, list an event:
       * `listen-for="submit"`. The default (`lifecycle:connected`) only
       * connects. An invalid form is not sent: the browser shows its
       * messages (skipped silently on `input` / `keydown` / `keyup`). A
       * `novalidate` form or a `formnovalidate` button sends unchecked.
       * @default lifecycle:connected
       * @values <EventName>… | lifecycle:connected
       */
      listenFor: {
        type: TokenList,
        defaultValue: () => ["lifecycle:connected"],
      },
      // state
      /** @state Connecting. */
      isConnecting: Boolean,
      /**
       * @state
       * The socket is open; forms send. Closed (closing counts) is
       * `is-mounted` without `is-connecting` / `is-open`; `is-mounted` is
       * off before it connects and after it is removed.
       */
      isOpen: Boolean,
      /**
       * @state
       * The connection failed / a send found the socket not open. Cleared
       * when the socket opens.
       */
      isError: Boolean,
      /**
       * @provision
       * The last message: `{ type: "message", data }`; `null` before the
       * first one. Text is parsed as JSON (text that is not JSON stays a
       * string); binary frames stay `Blob` / `ArrayBuffer`. Not reflected
       * as an attribute.
       * @type ProviderWebsocketProvision
       */
      provision:
        Object as unknown as ConstructorType<ProviderWebsocketProvision>,
      // private
      _entry: Object as unknown as ConstructorType<PoolEntry>,
      /** This instance's token in the pool. */
      _member: {
        type: Object,
        defaultValue: () => ({}),
      },
    },
  }),
])
  .withTypes<Methods>()
  .defineMethods({
    // Leaves any current socket, then joins the one for the current URL
    _join: ({
      socketUrl,
      socketProtocols,
      reconnectDelayMs,
      _entry,
      _member,
      _handleEvent,
    }) => {
      if (_entry) leave(_entry, _member);
      const entry = join(
        socketUrl!,
        socketProtocols ?? [],
        _member,
        reconnectDelayMs ?? null
      );
      return {
        removeListeners: _entry ? wire(_entry, _handleEvent) : [],
        addListeners: wire(entry, _handleEvent),
        _entry: entry,
        ...readyStates(entry.readyState),
        ...(entry.isError && { isError: true }),
      };
    },
    _leave: ({ _entry, _member, _handleEvent }) => {
      if (!_entry) return;
      leave(_entry, _member);
      return {
        removeListeners: wire(_entry, _handleEvent),
        _entry: null,
        ...readyStates(CLOSED),
      };
    },
    // One listener for every pool event
    _handleEvent: ({ ignoreMessages }, e: Event) => {
      const entry = e.target as PoolEntry;
      const { readyState } = entry;
      switch (e.type) {
        case "message":
          return !ignoreMessages && received(e as MessageEvent);
        case "connecting":
          return {
            ...readyStates(readyState),
            ...(entry.isError && { isError: true }),
          };
        case "open":
          return {
            ...readyStates(readyState),
            isError: false,
            emit: [`${TAG}-open`],
          };
        case "error":
          return {
            ...readyStates(readyState),
            isError: true,
            emit: [`${TAG}-error`, { detail: { readyState } }],
          };
        default: {
          // `close`: a drop; the pool owns the reconnect
          const { code, reason, wasClean } = e as CloseEvent;
          return {
            ...readyStates(CLOSED),
            emit: [`${TAG}-close`, { detail: { code, reason, wasClean } }],
          };
        }
      }
    },
  })
  .defineMethods({
    // a form's `action` / `method` and a command verb do not apply; the
    // connect fire sends nothing (joining is `onConnected`'s)
    _act: ({ _entry }, action: ProvidableAction) => {
      const { trigger, payload } = action;
      if (trigger === "lifecycle") return;
      const socket = _entry?.socket;
      if (!payload) {
        KitLogger.warn(TAG, "send: no form to send");
        return;
      }
      if (!_formSendable(action)) return;
      if (socket?.readyState !== 1) {
        KitLogger.warn(TAG, "send: socket not open");
        const readyState = socket?.readyState ?? CLOSED;
        return {
          isError: true,
          emit: [`${TAG}-error`, { detail: { readyState } }],
        };
      }
      socket.send(JSON.stringify(payload));
    },
  })
  // Connecting does not depend on `listen-for`. A move keeps the socket.
  .onConnected(
    ({ isMoving, socketUrl }) => !isMoving && !!socketUrl && { _join: [] }
  )
  .onDisconnected(
    ({ isMoving, _entry }) => !isMoving && !!_entry && { _leave: [] }
  )
  // The connect batch is served by `onConnected`
  .onEffect(
    ["socketUrl", "socketProtocols"],
    ({ isMounted, socketUrl }, previous) =>
      isMounted &&
      !("isMounted" in previous) &&
      (socketUrl ? { _join: [] } : "socketUrl" in previous && { _leave: [] })
  )
  .onPropChanged(
    "reconnectDelayMs",
    ({ reconnectDelayMs, _entry, _member }) => {
      if (_entry) setDelay(_entry, _member, reconnectDelayMs ?? null);
    }
  )
  .onCommand(
    "--connect",
    ({ socketUrl, isConnecting, isOpen }) =>
      !!socketUrl && !isConnecting && !isOpen && { _join: [] }
  )
  .onCommand("--close", () => ({ _leave: [] }))
  .onCommand("--send", (_, e) => ({ _runCommand: [e, null] }));

// <provider-websocket socket-url="wss://example.com/chat"></provider-websocket>
// <provider-websocket socket-url="wss://example.com/feed" reconnect-delay-ms="2000" ignore-messages></provider-websocket>
