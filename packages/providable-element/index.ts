import { KitLogger } from "@excom/kit-logger";
import { _ownForms, _parseListenFor, formToJson } from "@excom/kit-utils";
import { Neutron, TCommandEvent, TokenList } from "@excom/neutron";

/**
 * Whether a provider may send its action's form: the shared rule (see
 * `@excom/kit-utils`), re-exported for providers that do not depend on it.
 * @internal
 */
export { _formSendable } from "@excom/kit-utils";

/** What made the provider act. */
export type ProvidableTrigger = "event" | "lifecycle" | "command";

/** One request to act, handed to the composing element's `_act`. */
export interface ProvidableAction {
  trigger: ProvidableTrigger;
  /**
   * Verb of the command that asked (`--put` → `"put"`); `null` means the
   * provider's configured method.
   */
  verb: string | null;
  /** The provider's own form that is sent; `null` when it has none. */
  form: HTMLFormElement | null;
  /** Submit button / command invoker that belongs to `form`. */
  submitter: HTMLElement | null;
  /** `formToJson(form, submitter)`; `null` without a form. */
  payload: Record<string, unknown> | null;
  /** The `listen-for` event that fired it; `null` for a command / lifecycle. */
  event: Event | null;
}

/** Methods as the element exposes them; all private to provider packages. */
export interface ProvidableMethods {
  /** Hook: the composing element overrides it (`defineMethods({ _act })`). */
  _act: (action: ProvidableAction) => void;
  /**
   * Hook: `form-ref` matched no form when a trigger fired; nothing was
   * sent. Default: `is-error` on, `is-success` off, `<tag>-error` with
   * `{ message }`. A composer with its own error path overrides it.
   */
  _formMissing: (message: string) => void;
  /** A composer's `onCommand` handler forwards here. `verb`: see `ProvidableAction`. */
  _runCommand: (event: TCommandEvent, verb?: string | null) => void;
  /**
   * A composer's `onEffect([...address props])` forwards here with the
   * handler's `previous`. Re-runs `lifecycle:connected`.
   */
  _addressChanged: (previous: object) => void;
  /** (Re)binds the `listen-for` events on itself, and on `document` with `form-ref`. */
  _bindTriggers: () => void;
  /** Listener on the element: events that bubble from its subtree. */
  _handleTrigger: (event: Event) => void;
  /** Listener on `document`: events of `form-ref` forms outside the element. */
  _handleOutsideTrigger: (event: Event) => void;
}

/**
 * Marks a `submit` a provider prevented, so a second provider sending the
 * same form does not read it as a veto. `Symbol.for`: each provider's UMD
 * carries its own copy of this module.
 */
export const PROVIDABLE_TAKEN = Symbol.for("@excom/providable-element:taken");

/**
 * A received message as data: text is `JSON.parse`d, text that is not JSON
 * stays a string, anything else (`Blob`, `ArrayBuffer`) is kept as it is.
 * Providers send JSON and read JSON by default.
 */
export const parseMessage = (data: unknown): unknown => {
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

/**
 * Composition base for providers. `listen-for` says when a provider acts
 * (by default on connect and when its address changes); an event or
 * command sends its `<form>` along as JSON. To send a form, add
 * `listen-for="submit"`. A composing element says what "act" means (fetch,
 * read / write a store, open a stream, send a message) by overriding
 * `_act`. Not a registered element on its own (tag is intentionally
 * `noop-tag`): compose it via `Neutron.compose([ProvidableElement, …])`.
 *
 * @summary Shared triggers (`listen-for`) and form sending for providers.
 *
 * @listens submit - With `submit` in `listen-for`. The provider sends its
 *   own form and prevents that form's native submit; the submit button
 *   counts when it belongs to that form. A submit of another form fires
 *   it without a body and is not prevented. A submit another listener
 *   already prevented (a validation check), and a `method="dialog"`
 *   submit, are left alone.
 */
export const ProvidableElement = Neutron({
  tag: "noop-tag",
  props: {
    // options
    /**
     * @option
     * What makes the provider act, space-separated. Default
     * `lifecycle:connected`: on connect and whenever its address (URL /
     * key) changes, without a form. To send a form, list an event:
     * `listen-for="submit"` sends it on submit, `listen-for="input"` makes
     * a live search. Events are heard from its descendants (custom events
     * too) and from `form-ref` forms; nested providers that list the same
     * event all act, each with its own form. Empty (`listen-for=""`):
     * commands only. An invalid form is not sent: the browser shows its
     * messages (skipped silently on `input` / `keydown` / `keyup`). A
     * `novalidate` form or a `formnovalidate` button sends unchecked.
     * @default lifecycle:connected
     * @values <EventName>… | lifecycle:connected
     */
    listenFor: {
      type: TokenList,
      defaultValue: () => ["lifecycle:connected"],
    },
    /**
     * @option
     * The `<form>`(s) to send instead of the direct-child one, by CSS
     * selector (`#checkout`), anywhere in the page: for a form that sits
     * elsewhere, or inside a wrapper such as `<super-form>`. Their events
     * are heard too, and several providers may name the same form. With
     * several forms, the one the event / command button is in, else the
     * first. No match when an event / command fires: nothing sent,
     * `is-error`, and `<tag>-error` with `{ message }`.
     * @values <CSS Selector>
     */
    formRef: String,
    // private
    /** Event types currently bound, so a `listen-for` change can unbind them. */
    _boundEvents: {
      type: Array<string>,
      defaultValue: () => [] as string[],
    },
  },
})
  .withTypes<ProvidableMethods>()
  .defineMethods({
    // composers override
    _act: (_el, _action: ProvidableAction) => undefined,
    // `is-error` / `is-success` are the composer's (every provider has `is-error`)
    _formMissing: (el, message: string) => [
      { isError: true },
      (el as { isSuccess?: boolean }).isSuccess && { isSuccess: false },
      { emit: [`${el.localName}-error`, { detail: { message } }] },
    ],
    _runCommand: (el, { source }: TCommandEvent, verb: string | null = null) =>
      fire(el, "command", verb, formOf(source), source as HTMLElement | null),
    // the connect batch is served by `onConnected`
    _addressChanged: (el, previous: object) =>
      el.isMounted &&
      !("isMounted" in (previous ?? {})) &&
      actsOnConnect(el) &&
      fire(el, "lifecycle", null, null, null),
    _bindTriggers: (el) => {
      const {
        isMounted,
        listenFor,
        formRef,
        _boundEvents,
        _handleTrigger,
        _handleOutsideTrigger,
      } = el;
      // detached: tracked listeners are parked; `onConnected` rebinds
      if (!isMounted) return;
      const { events, lifecycles, unknown } = _parseListenFor(listenFor);
      warnIgnored(el, [
        ...unknown,
        ...lifecycles
          .filter((l) => l !== "connected")
          .map((l) => `lifecycle:${l}`),
      ]);
      // two methods: tracked listeners dedupe by (type, fn) whatever the target
      const outside = { target: document };
      return [
        {
          removeListeners: _boundEvents.flatMap((type) => [
            [type, _handleTrigger],
            [type, _handleOutsideTrigger, outside],
          ]),
        },
        {
          addListeners: events.flatMap((type) => [
            [type, _handleTrigger],
            ...(formRef ? [[type, _handleOutsideTrigger, outside]] : []),
          ]),
          _boundEvents: events,
        },
      ];
    },
    _handleTrigger: (el, e: Event) => {
      // own `<tag>-*` events: a list provider hears an inner provider's
      // `provider-fetch-success` without looping on its own
      if (e.target === el && e.type.startsWith(`${el.localName}-`)) return;
      return take(el, e);
    },
    _handleOutsideTrigger: (el, e: Event) => {
      if (el.contains(e.target as Node)) return;
      const origin = formOf(e.target);
      return (
        !!origin && _ownForms(el, el.formRef).includes(origin) && take(el, e)
      );
    },
  })
  .onConnected(
    (el) =>
      !el.isMoving && [
        { _bindTriggers: [] },
        actsOnConnect(el) && fire(el, "lifecycle", null, null, null),
      ]
  )
  .onPropChanged(["listenFor", "formRef"], () => ({ _bindTriggers: [] }));

/** What the helpers below read from the element. */
type ProviderLike = HTMLElement & {
  listenFor?: string[] | null;
  formRef?: string | null;
};

/** Tagged on submits a provider prevented. */
type MarkedEvent = Event & { [PROVIDABLE_TAKEN]?: true };

const actsOnConnect = ({ listenFor }: ProviderLike) =>
  _parseListenFor(listenFor).lifecycles.includes("connected");

/**
 * Picks the form to send, or reports a `form-ref` that matches none. A
 * lifecycle fire (connect, address change) never sends a form.
 * `origin` (the form the event / invoker is in) only chooses among the
 * provider's own forms; `submitter` counts when it belongs to the sent form.
 */
function fire(
  el: ProviderLike,
  trigger: ProvidableTrigger,
  verb: string | null,
  origin: HTMLFormElement | null,
  submitter: HTMLElement | null,
  event: Event | null = null
) {
  if (trigger === "lifecycle") {
    return { _act: [action(trigger, verb, null, null, null)] };
  }
  const forms = _ownForms(el, el.formRef);
  if (el.formRef && !forms.length) {
    const message = `<${el.localName}> form-ref="${el.formRef}" matches no <form>: nothing sent`;
    KitLogger.error(message);
    return { _formMissing: [message] };
  }
  const form = origin && forms.includes(origin) ? origin : (forms[0] ?? null);
  const owned = (submitter as { form?: unknown } | null)?.form === form;
  return {
    _act: [
      action(trigger, verb, form, form && owned ? submitter : null, event),
    ],
  };
}

const action = (
  trigger: ProvidableTrigger,
  verb: string | null,
  form: HTMLFormElement | null,
  submitter: HTMLElement | null,
  event: Event | null
): ProvidableAction => ({
  trigger,
  verb,
  form,
  submitter,
  payload: form ? formToJson(form, submitter) : null,
  event,
});

/**
 * Every listening provider acts. A `submit` someone else prevented is a
 * veto; a `dialog` submit is left alone; a provider prevents only the
 * submit of the form it sends.
 */
function take(el: ProviderLike, e: MarkedEvent) {
  const origin = formOf(e.target);
  if (e.type === "submit") {
    // `method="dialog"` closes its `<dialog>`: not a request
    if (isDialogSubmit(e as SubmitEvent, origin)) return;
    if (e.defaultPrevented && !e[PROVIDABLE_TAKEN]) return;
    if (origin && _ownForms(el, el.formRef).includes(origin)) {
      e.preventDefault();
      e[PROVIDABLE_TAKEN] = true;
    }
  }
  return fire(
    el,
    "event",
    null,
    origin,
    (e as SubmitEvent).submitter ?? null,
    e
  );
}

const isDialogSubmit = (
  { submitter }: SubmitEvent,
  form: HTMLFormElement | null
) =>
  (
    submitter?.getAttribute("formmethod") ??
    form?.getAttribute("method") ??
    ""
  ).toLowerCase() === "dialog";

/** The form itself, a control's form owner (incl. `form="id"`), else the closest. */
const formOf = (target: EventTarget | null): HTMLFormElement | null => {
  if (target instanceof HTMLFormElement) return target;
  if (!(target instanceof Element)) return null;
  // a control's form owner is final (`form="id"`, or none): no walk up
  return "form" in target
    ? ((target as { form: HTMLFormElement | null }).form ?? null)
    : target.closest("form");
};

const warnedIgnored = new WeakSet<Element>();

function warnIgnored(el: ProviderLike, tokens: string[]) {
  if (!tokens.length || warnedIgnored.has(el)) return;
  warnedIgnored.add(el);
  KitLogger.warn(
    `<${el.localName}> listen-for ignores ${tokens.join(" ")}: a provider acts on events and lifecycle:connected`
  );
}
