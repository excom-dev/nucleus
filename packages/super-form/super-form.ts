import { FetchableElement } from "@excom-dev/fetchable-element";
import { Nucleus } from "@excom-dev/nucleus";

/**
 * Turns a plain `<form>` into a zero-JS `fetch()` submit — intercepts
 * `submit`, converts the form's fields into a JSON payload (see
 * `formToJson()` below), and sends it to the form's `action` (or
 * `api-url` / `api-method`, if no `form-ref` form is found). Composes
 * `FetchableElement`, so `is-loading` / `is-success` / `is-error` / `data`
 * and every request-building attribute (headers, credentials, …) are
 * inherited — see that package's docs for the full list.
 *
 * Form field `name`s become JSON keys: dot-separated names nest
 * (`address.city` → `{ address: { city } }`) and a trailing `[]` collects
 * same-named fields into an array (`tags[]` → `{ tags: [...] }`).
 *
 * @summary Zero-JS `fetch()` submit for a plain `<form>`.
 *
 * @fires super-form-submit - Internal — dispatched whenever a submit is
 *   about to run (real `submit` or `super-form-trigger`). `event.detail`
 *   is `[url, requestInit]` as built by `getFetchArgs()`. Cancelable;
 *   default action calls `doFetch()`.
 * @listens submit - The default action of the `<form>` matched by
 *   `form-ref` (or any descendant `<form>`); prevented, then converted
 *   into `super-form-submit`.
 * @listens super-form-trigger - Dispatch this event (optionally with
 *   `event.detail` as custom `[url, requestInit]` overrides) to submit
 *   programmatically — the only option when `form-ref` points to a form
 *   that isn't a descendant, since this element can't hear its `submit`
 *   event directly. Propagation is stopped so ancestor `<super-form>`
 *   elements don't also react to it.
 * @default-action super-form-submit - Calls `doFetch(url, requestInit)`
 *   with the event's detail.
 *
 * @example
 * <super-form>
 *   <form action="/api/signup" method="post">
 *     <input name="email" type="email" required>
 *     <button type="submit">Sign up</button>
 *   </form>
 * </super-form>
 */
export const SuperForm = Nucleus.compose([
  FetchableElement,
  Nucleus({
    tag: "super-form",
    props: {
      /**
       * @option
       * CSS selector for the `<form>` to intercept. The form's
       * `action` / `method` / `enctype` take priority over `api-url` /
       * `api-method` below. Must be a descendant to be heard directly —
       * point elsewhere and trigger via `super-form-trigger` instead.
       * @default :scope form
       * @values <CSS Selector>
       */
      formRef: {
        type: String,
        // if reffing a form that is not a descendant, this element will not hear the `submit` event and thus must be triggered manually via `super-form-trigger` event
        defaultValue: () => ":scope form",
      },
      /**
       * @option
       * HTTP method used when the form itself has no `method`.
       * @default POST
       */
      apiMethod: {
        type: String,
        defaultValue: () => "POST",
      },
    },
  }),
])
  .onEvent("submit", ({ getFetchArgs }, e) => {
    // stop form submit
    e.preventDefault();
    return {
      emit: ["super-form-submit", { detail: [getFetchArgs()] }],
    };
  })
  .onEvent("super-form-trigger", ({ getFetchArgs }, e) => {
    // stop propagation of this event to prevent any parent elements from submitting
    e.stopPropagation();
    return {
      emit: ["super-form-submit", { detail: [getFetchArgs(e.detail)] }],
    };
  })
  .onEventDefault("super-form-submit", (_, { detail }) => ({
    doFetch: [detail[0], detail[1]],
  }));
