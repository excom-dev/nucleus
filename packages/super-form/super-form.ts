import { KitLogger } from "@excom/kit-logger";
import { _ownForms } from "@excom/kit-utils";
import { ConstructorType, Neutron } from "@excom/neutron";

const TAG = "super-form";

/** Form-level facts, published as `provision`. */
export interface SuperFormProvision {
  /** Names of the controls that differ from their default. */
  dirty: string[];
  /** `validationMessage` per invalid named control. */
  errors: Record<string, string>;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Form events heard bubbling. */
const EVENTS = ["input", "change", "reset"];
/**
 * Heard in capture: `invalid` does not bubble, and the `submit` veto must run
 * before any provider, whichever element wraps the other.
 */
const CAPTURED = ["invalid", "submit"];
/** Quark fills / renders forms through attributes and fires no event. */
const OBSERVED: MutationObserverInit = {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: [
    "value",
    "checked",
    "selected",
    "required",
    "disabled",
    "readonly",
    "pattern",
    "min",
    "max",
    "step",
    "minlength",
    "maxlength",
    "multiple",
    "type",
    "name",
  ],
};
const BUTTON_TYPES = ["submit", "reset", "button", "image"];
/** What the browser's value sanitization reads, `value` last. */
const SANITIZE_ATTRS = ["type", "min", "max", "step", "multiple", "value"];

const toggleListeners = (
  root: Node | null | undefined,
  handler: (e: Event) => void,
  on: boolean
) => {
  const method = on ? "addEventListener" : "removeEventListener";
  EVENTS.forEach((type) => root?.[method](type, handler));
  CAPTURED.forEach((type) => root?.[method](type, handler, true));
};

/** Its form: the direct-child `<form>`, else the first `form-ref` form (the providers' rule). */
const formOf = (el: HTMLElement & { formRef?: string | null }) =>
  _ownForms(el, el.formRef)[0] ?? null;

/** Enabled controls that hold a value (no buttons / fieldsets / outputs). */
const controlsOf = (form: HTMLFormElement) =>
  [...form.elements].filter(
    (c): c is Control =>
      (["select", "textarea"].includes(c.localName) ||
        (c.localName === "input" &&
          !BUTTON_TYPES.includes((c as HTMLInputElement).type))) &&
      !c.matches(":disabled")
  );

/** The value a reset restores: `defaultValue` sanitized (a range / color with no `value`). */
const defaultValueOf = (input: HTMLInputElement) => {
  const probe = input.ownerDocument.createElement("input");
  SANITIZE_ATTRS.forEach((name) => {
    const value = input.getAttribute(name);
    if (value !== null) probe.setAttribute(name, value);
  });
  return probe.value;
};

/** Selected options after a reset: `selected` attributes, else the first enabled option of a dropdown. */
const defaultOptionsOf = (select: HTMLSelectElement) => {
  const options = [...select.options];
  const marked = options.filter((o) => o.hasAttribute("selected"));
  if (select.multiple) return marked;
  const fallback = select.size > 1 ? null : options.find((o) => !o.disabled);
  return [marked.slice(-1)[0] ?? fallback].filter(Boolean);
};

/** Attributes, not `defaultChecked` / `defaultSelected`: the same thing, and present everywhere. */
const isDirty = (c: Control) => {
  if (c.localName === "select") {
    const select = c as HTMLSelectElement;
    const defaults = defaultOptionsOf(select);
    return [...select.options].some((o) => o.selected !== defaults.includes(o));
  }
  const input = c as HTMLInputElement;
  if (input.type === "checkbox" || input.type === "radio")
    return input.checked !== input.hasAttribute("checked");
  if (input.type === "file") return !!input.files?.length;
  return (
    input.value !== input.defaultValue &&
    (c.localName === "textarea" || input.value !== defaultValueOf(input))
  );
};

/** From `validity`: `checkValidity()` would fire `invalid`. */
const isFailing = (c: Control) =>
  c.willValidate !== false && c.validity?.valid === false;

const factsOf = (form: HTMLFormElement | null) => {
  const controls = form ? controlsOf(form) : [];
  const failing = controls.filter(isFailing);
  const provision: SuperFormProvision = {
    dirty: [
      ...new Set(
        controls.filter((c) => c.name && isDirty(c)).map((c) => c.name)
      ),
    ],
    // the first control of a name wins (a radio group fails as one)
    errors: Object.fromEntries(
      failing
        .filter(
          (c, i) => c.name && failing.findIndex((o) => o.name === c.name) === i
        )
        .map((c) => [c.name, c.validationMessage])
    ),
  };
  return { provision, isInvalid: failing.length > 0 };
};

const sameFacts = (a: SuperFormProvision, b?: SuperFormProvision | null) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Methods as the element exposes them; typed up front so they can reach each other. */
interface Methods {
  _bind: () => void;
  _unbind: () => void;
  _sync: () => void;
  _handleEvent: (e: Event) => void;
  _handleReset: (e: Event) => void;
}

/**
 * Form state for CSS and Quark: unsaved changes (`is-dirty`), validity
 * (`is-invalid`) and submit attempts (`was-submitted`) as attributes, plus
 * the dirty field names and each field's validation message as
 * `provision`. Disable Save until something changed, warn before leaving
 * with unsaved changes, show inline errors only after the first submit.
 * Wrap a native `<form>`; to send it, pair with a provider
 * (`<provider-fetch listen-for="submit" form-ref="…">`).
 *
 * @summary Dirty fields, validation errors and submit state for a `<form>`.
 *
 * @descendant form - The native `<form>` to track: its direct child (see
 *   `form-ref`).
 *
 * @listens input - Recomputes the facts.
 * @listens change - Recomputes the facts.
 * @listens submit - Sets `was-submitted`. Prevented while the form is
 *   invalid (only a `novalidate` form submits then), unless the submit
 *   button has `formnovalidate`: providers send nothing.
 * @listens invalid - Sets `was-submitted` (a submit blocked by validation).
 * @listens reset - Clears `was-submitted`; recomputes once the form reset.
 *
 * @command --submit - Submits the form as its submit button would
 *   (`requestSubmit()`): validation, `submit` listeners and providers run.
 * @command --reset - Resets the form to its defaults.
 * @command --validate - Shows the browser's validation messages
 *   (`reportValidity()`) without submitting or setting `was-submitted`.
 *
 * @example
 * <super-form>
 *   <form>
 *     <input name="email" type="email" value="ada@example.com" required>
 *     <button>Save</button>
 *   </form>
 * </super-form>
 */
export const SuperForm = Neutron({
  tag: "super-form",
  props: {
    // options
    /**
     * @option
     * The `<form>` to track instead of the direct-child one, by CSS
     * selector (`#checkout`), anywhere in the page: a form inside a
     * provider, or outside the element. With a provider, either may wrap
     * the other; the one that is not the form's parent names it with
     * `form-ref`. A form added to the page later is picked up by the next
     * command, `form-ref` change or reconnect.
     * @values <CSS Selector>
     */
    formRef: String,
    // state
    /**
     * @state
     * A named control differs from its default (its `value` / `checked` /
     * `selected` attribute): unsaved changes. Enable a Save button /
     * "leave page?" prompt on it. A form Quark fills through those
     * attributes starts clean.
     */
    isDirty: Boolean,
    /**
     * @state
     * A control fails constraint validation (`required`, `pattern`,
     * `type="email"`, `min`, custom validity…).
     */
    isInvalid: Boolean,
    /**
     * @state
     * A submit was attempted, valid or not; cleared on reset. Show inline
     * errors only after the first attempt.
     */
    wasSubmitted: Boolean,
    /**
     * @provision
     * `{ dirty, errors }`: names of the dirty controls, and the
     * `validationMessage` of each invalid named control. Replaced only when
     * its content changes. Not reflected as an attribute.
     * @type SuperFormProvision
     */
    provision: Object as unknown as ConstructorType<SuperFormProvision>,
    // private
    _form: { type: HTMLFormElement, store: "weak" },
    // where the listeners / observer are: the element, or an outside form
    _root: { type: Object as unknown as ConstructorType<Node>, store: "weak" },
    _observer: Object as unknown as ConstructorType<MutationObserver>,
    // `--validate` running: its `invalid` events are not a submit attempt
    _isValidating: Boolean,
  },
})
  .withTypes<Methods>()
  .defineMethods({
    // (Re)resolve the form; listeners and observer move only with the root.
    // Another form (or none) starts unsubmitted
    _bind: (el) => {
      const form = formOf(el);
      const root = form && !el.contains(form) ? form : el;
      const reset = form !== el._form && { wasSubmitted: false };
      if (root === el._root)
        return [{ _form: form }, reset, { _sync: [] }].filter(Boolean);
      el._observer?.disconnect();
      toggleListeners(el._root, el._handleEvent, false);
      toggleListeners(root, el._handleEvent, true);
      const observer = new MutationObserver(() => el._bind());
      observer.observe(root, OBSERVED);
      return [
        { _form: form, _root: root, _observer: observer },
        reset,
        { _sync: [] },
      ].filter(Boolean);
    },
    _unbind: ({ _observer, _root, _handleEvent }) => {
      _observer?.disconnect();
      toggleListeners(_root, _handleEvent, false);
      return { _form: null, _root: null, _observer: null };
    },
    _sync: ({ isConnected, _form, provision: previous }) => {
      if (!isConnected) return;
      const { provision, isInvalid } = factsOf(_form ?? null);
      return [
        { isDirty: provision.dirty.length > 0, isInvalid },
        !sameFacts(provision, previous) && { provision },
      ].filter(Boolean);
    },
    _handleEvent: (el, e: Event) => {
      const form = el._form;
      const target = e.target as Element & { form?: HTMLFormElement | null };
      if (!form || (target !== form && target.form !== form)) return;
      // a form resets its controls after its `reset` event, unless prevented
      if (e.type === "reset") {
        setTimeout(el._handleReset, 0, e);
        return;
      }
      // the validation veto: a `novalidate` form submits while invalid;
      // providers leave a prevented submit alone. `formnovalidate` opts out
      if (
        e.type === "submit" &&
        !(e as SubmitEvent).submitter?.hasAttribute("formnovalidate") &&
        controlsOf(form).some(isFailing)
      ) {
        e.preventDefault();
      }
      const attempted =
        e.type === "submit" || (e.type === "invalid" && !el._isValidating);
      return [attempted && { wasSubmitted: true }, { _sync: [] }].filter(
        Boolean
      );
    },
    // a prevented reset changed nothing
    _handleReset: (_, e: Event) =>
      [!e.defaultPrevented && { wasSubmitted: false }, { _sync: [] }].filter(
        Boolean
      ),
  })
  // no form yet / a removed one: an outside `form-ref` form may have arrived
  .onCommand(["--submit", "--reset", "--validate"], (el, { command }) => {
    if (!el._form?.isConnected) el._bind();
    const { _form } = el;
    if (!_form) {
      KitLogger.warn(
        TAG,
        el.formRef
          ? `${command}: form-ref="${el.formRef}" matches no <form>`
          : `${command}: no direct-child <form> (wrapped or nested? name it with form-ref)`
      );
      return;
    }
    if (command === "--submit") return { _form: { requestSubmit: [] } };
    if (command === "--reset") return { _form: { reset: [] } };
    return [
      { _isValidating: true },
      { _form: { reportValidity: [] } },
      { _isValidating: false },
      { _sync: [] },
    ];
  })
  .onEffect(["formRef"], ({ isMounted }) => isMounted && { _bind: [] })
  // a move re-resolves an outside `form-ref`; a real removal unbinds
  .onConnected(() => ({ _bind: [] }))
  .onDisconnected(({ isMoving }) => !isMoving && { _unbind: [] });
