import { Nucleus } from "../../nucleus";

const CONFIG = {
  tag: "noop-tag",
  props: {
    abortController: {
      type: "object",
      defaultValue: () => new AbortController(),
    },
  },
} as const;

export const AbortControllerBase = Nucleus<
  { abortController: AbortController },
  typeof CONFIG
>(CONFIG).defineEffectors({
  doAbort: ({ abortController }, reason?: any) => {
    abortController.abort(reason);
    return { abortController: new AbortController() };
  },
});
