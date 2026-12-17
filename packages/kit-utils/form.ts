import { _isNumber } from "./common";
import { selectAll } from "./dom";
import * as pathval from "pathval";

export function parseFormInputValue(
  root,
  input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | undefined,
  key,
  value
) {
  if (input) {
    if (["number", "range"].includes(input.type)) {
      return Number(value);
    }
    if (input.type === "checkbox") {
      if (typeof value === "string" && !["on", "off"].includes(value)) {
        return Array.from(root.querySelectorAll(`[name="${key}"]:checked`)).map(
          (input) => {
            return (input as HTMLInputElement).value;
          }
        );
      } else {
        return (input as HTMLInputElement).checked;
      }
    }
    if (input.type === "radio") {
      const _input = root.querySelector(`[name="${key}"]:checked`);
      return _input?.checked ? value : null;
    }
    if (input instanceof HTMLSelectElement && input.multiple) {
      return Array.from(input.options)
        .filter((option) => option.selected)
        .map((option) => option.value);
    }
    return value;
  }
  return value;
}

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** `FormData(form, submitter)` throws for anything but a submit button of `form`. */
const isSubmitButtonOf = (
  form: HTMLFormElement,
  el: HTMLElement | null | undefined
): el is HTMLButtonElement | HTMLInputElement =>
  ((el instanceof HTMLButtonElement && el.type === "submit") ||
    (el instanceof HTMLInputElement &&
      ["submit", "image"].includes(el.type))) &&
  el.form === form;

/**
 * Serialize a form to a nested JSON object. Field names are paths
 * (`address.city`, `tags[]`); values are typed from the control
 * (`number` / `range` → number, checkbox → boolean or checked-values array,
 * multi-select → array). Form-associated controls (`form="id"`) count like
 * descendants, as they do for `FormData`.
 *
 * Controls are indexed once by `name` from `form.elements`, so a form with
 * thousands of fields serializes in one pass (no per-field selector query).
 *
 * `submitter`: a named submit button of `form` adds its `name` / `value`, as
 * a native submit does (`<button name="intent" value="archive">`). Anything
 * else is ignored.
 */
export function formToJson(
  form: HTMLFormElement,
  submitter?: HTMLElement | null
) {
  const json = {};
  const formData = new FormData(
    form,
    isSubmitButtonOf(form, submitter) ? submitter : null
  );
  /* name → controls, document order. `form.elements` also lists
   * controls associated via `form=`, matching `FormData`. */
  const byName = new Map<string, FormControl[]>();
  for (const control of Array.from(form.elements) as FormControl[]) {
    const name = control.getAttribute("name");
    if (!name) continue;
    const list = byName.get(name);
    if (list) list.push(control);
    else byName.set(name, [control]);
  }
  const formEntries: Array<[string, FormDataEntryValue | string]> = [
    ...formData.entries(),
    // include unchecked checkboxes
    ...Array.from(
      form.querySelectorAll<HTMLInputElement>(
        "input[name][type='checkbox']:not([value]):not(:checked)"
      )
    ).map((input): [string, string] => [
      input.name,
      input.checked ? input.value : "off",
    ]),
  ];
  const arrayPaths = {};
  formEntries.forEach(([key, value]) => {
    if (key?.includes("[]")) {
      if (_isNumber(arrayPaths[key])) {
        arrayPaths[key] += 1;
      } else {
        arrayPaths[key] = 0;
      }
      const arrayKey = key.replace("[]", `[${arrayPaths[key]}]`);
      const found = byName.get(key)?.find((control) => control.value === value);
      const parsedValue = parseFormInputValue(form, found, key, value);
      pathval.setPathValue(json, arrayKey, parsedValue);
    } else if (key) {
      const parsedValue = parseFormInputValue(
        form,
        byName.get(key)?.[0],
        key,
        value
      );
      pathval.setPathValue(json, key, parsedValue);
    }
  });
  return json;
}

const isForm = (el: Element): el is HTMLFormElement => el.localName === "form";

/**
 * The `<form>`s an element owns: the ones `formRef` (a CSS selector) names,
 * else its direct-child `<form>`s. Providers and `super-form` share this
 * rule: a deeper form, or the form an event came from, never counts.
 * Resolved on every call; nothing is stored. An invalid selector names no
 * form (callers report a missing form) instead of throwing.
 * @internal
 */
export const _ownForms = (
  el: Element,
  formRef?: string | null
): HTMLFormElement[] => {
  if (!formRef) return [...el.children].filter(isForm);
  try {
    // `:scope` on the element first: no attribute write. Only a selector
    // that reaches outside it (`:scope + form`) falls back to `selectAll`,
    // which must tag the element for `:scope` to mean it page-wide
    const own = formRef.includes(":scope")
      ? [...el.querySelectorAll(formRef)]
      : [];
    return (
      own.length ? own : (selectAll(formRef, { scope: el }) ?? [])
    ).filter(isForm);
  } catch {
    return [];
  }
};

/** Typing triggers: a validation popup here would take focus mid-word. */
const TYPING = ["input", "keydown", "keyup"];

/**
 * Whether a provider may send `form` for a trigger, as `requestSubmit()`
 * decides: a `novalidate` form or a `formnovalidate` submitter skips the
 * check, and the form's own `submit` event was already checked by the
 * browser. An invalid form shows the browser's messages
 * (`reportValidity()`), except on a typing event or an event from outside
 * the form, where it is skipped silently. No form: nothing to check.
 *
 * Reads `validity` rather than calling `checkValidity()`: a silent skip
 * fires no `invalid` (`super-form` counts that as a submit attempt).
 * @internal
 */
export const _formSendable = ({
  form,
  submitter,
  event,
}: {
  form: HTMLFormElement | null;
  submitter?: HTMLElement | null;
  /** What fired the send; `null` for a command. */
  event?: Event | null;
}): boolean => {
  if (
    !form ||
    form.noValidate ||
    submitter?.hasAttribute("formnovalidate") ||
    (event?.type === "submit" && event.target === form)
  )
    return true;
  const valid = [...form.elements].every(
    (c) =>
      (c as HTMLInputElement).willValidate === false ||
      (c as HTMLInputElement).validity?.valid !== false
  );
  // Show the messages for a command or a non-typing event from the form
  // itself; a send from elsewhere (another element's event) stays silent,
  // so focus never jumps to a form the user is not working in.
  const fromForm =
    !event || (event.target instanceof Node && form.contains(event.target));
  if (!valid && fromForm && !TYPING.includes(event?.type ?? ""))
    form.reportValidity();
  return valid;
};
