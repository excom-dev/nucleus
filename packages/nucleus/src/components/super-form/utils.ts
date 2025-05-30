import * as pathval from "pathval";

export function parseValue(
  root,
  input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  key,
  value
) {
  if (input) {
    if (["number", "range"].includes(input.type)) {
      return Number(value);
    }
    if (input.type === "checkbox") {
      if (typeof value === "string" && value !== "on") {
        return [...root.querySelectorAll(`[name="${key}"]:checked`)].map(
          (input) => {
            return input.value;
          }
        );
      }
      return input.value === "on" || input.value;
    }
    if (input.type === "radio") {
      const _input = root.querySelector(`[name="${key}"]:checked`);
      return _input?.checked ? value : null;
    }
    if (input instanceof HTMLSelectElement && input.multiple) {
      return [...input.options]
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
  const formEntries = [...formData.entries()];
  const arrayPaths = {};
  formEntries.forEach(([key, value]) => {
    if (key.includes("[]")) {
      if (!isNaN(arrayPaths[key])) {
        arrayPaths[key] += 1;
      } else {
        arrayPaths[key] = 0;
      }
      const arrayKey = key.replace("[]", `[${arrayPaths[key]}]`);
      const parsedValue = parseValue(
        form,
        [...form.querySelectorAll(`[name="${key}"]`)].find(
          (i) => i?.value === value
        ),
        key,
        value
      );
      pathval.setPathValue(json, arrayKey, parsedValue);
    } else {
      const parsedValue = parseValue(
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

export function jsonToQueryParams(json) {
  const params = new URLSearchParams();
  Object.entries(json).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((v) => params.append(`${key}[]`, v));
    } else if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  });
  return params.toString();
}