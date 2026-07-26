import { FetchableElement } from "@excom-dev/fetchable-element";
import { Nucleus } from "@excom-dev/nucleus";

export const SuperForm = Nucleus.compose([
  FetchableElement,
  Nucleus({
    tag: "super-form",
    props: {
      formRef: {
        type: String,
        // if reffing a form that is not a descendant, this element will not hear the `submit` event and thus must be triggered manually via `super-form-trigger` event
        defaultValue: () => ":scope form",
      },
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
