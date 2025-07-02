import { Nucleus } from "../../nucleus";

const CONFIG = {
  tag: "noop-tag",
  props: {
    abortController: "object",
    doAbort: "effector",
  },
} as const;

export const AbortControllerBase = Nucleus<
  { abortController: AbortController },
  typeof CONFIG
>(CONFIG).onConstructed((element) => ({
  abortController: new AbortController(),
  doAbort: (reason?: any) => {
    element.abortController.abort(reason);
    return { abortController: new AbortController() };
  },
}));
