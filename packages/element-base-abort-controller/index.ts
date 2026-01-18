import { Nucleus } from "@excom-dev/nucleus";

export const AbortControllerBase = Nucleus({
  tag: "noop-tag",
  props: {
    // private state
    abortController: {
      type: AbortController,
      defaultValue: () => new AbortController(),
    },
  },
}).defineMethods({
  doAbort: ({ abortController }, reason?: any) => {
    abortController?.abort(reason);
    return { abortController: new AbortController() };
  },
});

