import { Nucleus } from "../../nucleus";

const CONFIG = {
  tag: "noop-tag",
  props: {
    abortController: "object",
  },
} as const;

export const AbortControllerBase = Nucleus<
  { abortController: AbortController },
  typeof CONFIG
>(CONFIG)
  .defineEffectors({
    doAbort: ({ abortController }, reason?: any) => {
      abortController.abort(reason);
      return { abortController: new AbortController() };
    },
  })
  .onConnected(() => ({
    abortController: new AbortController(),
  }));
