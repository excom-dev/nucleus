/**
 * The example apps, read from the shell's own routes: every `<spa-route
 * route-href="/examples/<slug>" data-app data-files>` of `index.html`, inlined
 * at build. The embed page (`embed.html`, `/embed/<slug>`) looks slugs up here,
 * so a new example route is embeddable with no second list.
 */
import shell from "./index.html?raw";

export type Example = {
  /** view name under `/views/<app>/` */
  app: string;
  /** editable file extensions, space separated (`data-files`) */
  files: string;
};

const PREFIX = "/examples/";

/** The shell parsed inert (a template's content): nothing in it loads or runs. */
const parsed = Object.assign(document.createElement("template"), {
  innerHTML: shell,
}).content;

const EXAMPLES = new Map<string, Example>(
  [
    ...parsed.querySelectorAll(`spa-route[route-href^="${PREFIX}"][data-app]`),
  ].map((route) => [
    route.getAttribute("route-href")!.slice(PREFIX.length),
    {
      app: route.getAttribute("data-app")!,
      files: route.getAttribute("data-files")!,
    },
  ])
);

/** The example at `/examples/<slug>`, else `undefined`. */
export const exampleOf = (slug: string): Example | undefined =>
  EXAMPLES.get(slug);
