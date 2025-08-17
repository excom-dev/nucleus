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
  .defineEffector("doAbort", (element, reason?: any) => {
    element.abortController.abort(reason);
    return { abortController: new AbortController() };
  })
  .onConstructed(() => ({
    abortController: new AbortController(),
  }));
