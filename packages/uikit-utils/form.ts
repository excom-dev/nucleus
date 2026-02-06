import { isNumber } from "./common";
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

export function formToJson(form) {
  const json = {};
  const formData = new FormData(form);
  const formEntries = [
    ...formData.entries(),
    // include unchecked checkboxes
    ...Array.from(
      form.querySelectorAll(
        "input[name][type='checkbox']:not([value]):not(:checked)"
      )
    ).map((input) => [
      (input as HTMLInputElement).name,
      (input as HTMLInputElement).checked
        ? (input as HTMLInputElement).value
        : "off",
    ]),
  ];
  const arrayPaths = {};
  formEntries.forEach(([key, value]) => {
    if (key?.includes("[]")) {
      if (isNumber(arrayPaths[key])) {
        arrayPaths[key] += 1;
      } else {
        arrayPaths[key] = 0;
      }
      const arrayKey = key.replace("[]", `[${arrayPaths[key]}]`);
      const found = Array.from(form.querySelectorAll(`[name="${key}"]`)).find(
        (i) => (i as HTMLInputElement).value === value
      ) as
        | HTMLInputElement
        | HTMLSelectElement
        | HTMLTextAreaElement
        | undefined;
      const parsedValue = parseFormInputValue(form, found, key, value);
      pathval.setPathValue(json, arrayKey, parsedValue);
    } else if (key) {
      const parsedValue = parseFormInputValue(
        form,
        form.querySelector(`[name="${key}"]`),
        key,
        value
      );
      pathval.setPathValue(json, key, parsedValue);
    }
  });
  return json;
}
