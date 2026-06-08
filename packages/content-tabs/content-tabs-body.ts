import { Nucleus } from "@excom-dev/nucleus";

export const ContentTabsBody = Nucleus({
  tag: "content-tabs-body",
  props: {
    // hybrid
    isOpen: Boolean,
    tabName: String,
  },
});
