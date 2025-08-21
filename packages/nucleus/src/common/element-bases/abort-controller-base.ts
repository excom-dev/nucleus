import { Nucleus } from "../../nucleus";

export const AbortControllerBase = Nucleus({
  tag: "noop-tag",
  props: {
    abortController: {
      type: AbortController,
      defaultValue: () => new AbortController(),
    },
  },
}).defineEffectors({
  doAbort: ({ abortController }, reason?: any) => {
    abortController?.abort(reason);
    return { abortController: new AbortController() };
  },
});
