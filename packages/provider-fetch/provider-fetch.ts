import { FetchableElement } from "@excom-dev/fetchable-element";
import { Nucleus } from "@excom-dev/nucleus";

/**
 * Zero-JS `fetch()` — composes `FetchableElement` and auto-fetches
 * whenever `api-url` is set (or changes) while not `is-paused`. Trigger
 * a manual re-fetch from anywhere by dispatching `provider-fetch-trigger`
 * at the element (`<event-handler fire-event="provider-fetch-trigger">`
 * is the common way).
 *
 * All request-building attributes (`api-method`, headers, `form-ref`,
 * …) and lifecycle state (`is-loading` / `is-success` / `is-error` /
 * `data`) are inherited from `FetchableElement` — see that package's
 * docs for the full attribute list.
 *
 * @fires provider-fetch-submit - Internal — dispatched whenever a fetch
 *   is about to run (auto-fetch or `provider-fetch-trigger`).
 *   `event.detail` is `[url, requestInit]` as built by
 *   `getFetchArgs()`. Cancelable; default action calls `doFetch()`.
 * @listens provider-fetch-trigger - Dispatch this event (optionally with
 *   `event.detail` as custom `[url, requestInit]` overrides) to force a
 *   re-fetch. Propagation is stopped so ancestor `<provider-fetch>`
 *   elements don't also react to it.
 * @default-action provider-fetch-submit - Calls `doFetch(url,
 *   requestInit)` with the event's detail.
 */
export const ProviderFetch = Nucleus.compose([
  FetchableElement,
  Nucleus({
    tag: "provider-fetch",
    props: {
      /**
       * @option
       * Pause auto-fetch. While set, `api-url` changes are ignored;
       * `provider-fetch-trigger` still works.
       */
      isPaused: Boolean,
    },
  }),
])
  .onPropChanged(
    ["apiUrl", "isPaused"],
    ({ apiUrl, isPaused, getFetchArgs }) =>
      apiUrl &&
      !isPaused && {
        emit: ["provider-fetch-submit", { detail: [getFetchArgs()] }],
      }
  )
  .onEvent("provider-fetch-trigger", ({ getFetchArgs }, e) => {
    // stop propagation of this event to prevent any parent elements from submitting
    e.stopPropagation();
    return {
      emit: ["provider-fetch-submit", { detail: [getFetchArgs(e.detail)] }],
    };
  })
  .onEventDefault("provider-fetch-submit", (_, { detail }) => ({
    doFetch: [detail[0], detail[1]],
  }));
