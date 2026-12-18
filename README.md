<h1 align="center"><img src="packages/docs-site/public/img/nucleus.svg" width="44" align="absmiddle" alt="" style="margin-right: 8px;">&nbsp;The Nucleus Stack</h1>

**Native Web Apps**  —  zero app JS  ·  zero build  ·  AI optimized  ·  human readable

Build rich, app-like experiences in plain HTML: routing, drawers, tabs, forms, live data, passkeys, touch gestures, view transitions. Drop in ready-made elements, describe behavior in a few CSS-like rules, and ship. Far less code to write, and far less to maintain.

[Live demo](https://nucleus.excom.dev/examples/todos): fully RESTful Todo app - under 50 lines of code, zero app JS, no build process.

[![The Todo demo: the running app beside its HTML, Quark and CSS](packages/docs-site/public/img/todo-demo.png)](https://nucleus.excom.dev/examples/todos)

## What you get

- **Far less code** — Ready-made elements cover the hard parts, a few rules cover the rest. Less to write, review, and maintain.
- **Little to no JavaScript** — The vast majority of UI needs none. For the complex cases, call out to your own plain functions.
- **No build step** — Load it from a CDN and you're running. No compiler, no bundler, no toolchain to keep alive.
- **Native-feeling UX** — Page transitions, touch gestures, drawers, lazy-loaded views. The polish people expect from an app, already built.
- **Readable by people** — Your page is your app. Open the inspector and every value, binding, and state is right there, live.
- **Ready for AI** — A declarative page is something an assistant can read, write, and check without guessing. The docs ship as Markdown and [llms.txt](https://nucleus.excom.dev/llms.txt).
- **Fewer bugs** — The page is the single source of truth, so the UI can never disagree with the data behind it.
- **Search friendly** — It's real HTML, and it prerenders to static pages that search engines and AI crawlers read as written.
- **Lightweight** — The whole stack is just over ~50kb compressed, smaller than some UI framework cores alone.
- **Fits what you have** — Add one element to an existing site, or build the whole app with it.

## See it in a real app

[Wrenfield](https://wrenfield.excom.dev) is a fictional, full-featured ecommerce site: prerendered pages, single-page navigation, web AR / 3D models, passkeys, view transitions, touch gestures, and more. Try it on mobile to get a native-like experience. Wrenfield was built with no app JS and no UI build process.

## Try it

A new project is one command, a prerendered app built with Vite ([open in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/vite)):

```bash
npm create @excom/nucleus
```

`-- --template cdn` writes the [Quick Start](https://nucleus.excom.dev/docs/quick_start) page instead: no install, no build ([open in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/cdn)). In an existing project, the whole stack is one install:

```bash
npm install @excom/nucleus-kit
```

Then `import "@excom/nucleus-kit"` and `@import "@excom/nucleus-kit/basic.css"`. No package manager? Load both from unpkg - see [Quick Start](https://nucleus.excom.dev/docs/quick_start).

## What's in the stack

- **NucleusKit elements** — A growing catalog of drop-in custom elements, including: drawers, tabs, tables, lazy views, forms, routing, passkeys, data fetching, and more.
- **Quark** — Like CSS, for document mutation. Select elements, bind data, stamp lists, wire events, and drive state transitions with simple rules instead of imperative code.
- **Valence.css** — Semantic, classless CSS that caters to both native and custom elements, with themes, light/dark schemes, and design tokens. Designed for easy drop-in. Optional.
- **Neutron** — The small JS factory used to author the elements above. Reach for it only when the NucleusKit catalog lacks what you need. Optional.

Every piece stands alone. Use one element on an existing site, or compose the whole stack into a full single-page app. `nucleus-kit` bundles it all behind one import; if you find you only use a handful of elements, install those packages à la carte instead (`@excom/content-drawer`, `@excom/quark-sheet`, …) and skip the rest. Every package in `packages/` is published to npm under the `@excom` scope.

## How it works

Your HTML __*is*__ the app! Drop in custom elements that each have a single responsibility, then author CSS-derived rules that observe the page and react accordingly. The source of truth - your HTML - is what the browser paints.

**No components, no virtual DOM, no second copy of application state tucked away in JS memory, and no build process.**

- **Real HTML** — No special frameworks, rendering wizardry, or "HTML-in-my-JS" / "JS-in-my-HTML" DSLs. Just HTML, with a separate, synergistic guest: Quark.
- **Composable pieces** — Templates, behavior, and custom logic are all decoupled, so every piece is reusable anywhere.
- **Declarative business behavior** — The vast majority of your proprietary behaviors exist as simple rules, rather than buried inside imperative spaghetti code.
- **Accessible by default** — Declarative & ARIA state is the state... not a mirror someone forgot to update.
- **No reconciliation tax** — No large in-memory copies of state / DOM to rebuild and diff with every change.

The architecture behind it is [ASO (Adapter, State, Orchestrator)](https://nucleus.excom.dev/docs/adapter_state_orchestrator). [Core Concepts](https://nucleus.excom.dev/docs/core_concepts) covers the mental model in one sitting.

## Where it shines

Content-rich sites, complex data-driven business rules, progressive enhancement of static/server-rendered pages, embedded user experiences. See [Limitations](https://nucleus.excom.dev/docs/limitations) for the edges.

The Nucleus Stack also opens up new possibilities that were not easily served by any UI technology before:
- zero-build-tool UIs (e.g. on-the-fly generation)
- declarative & auditable target for LLM UI building
- programmatic assembly of rich UX (like a CMS)
- incremental upgrading of static/legacy SSR sites
- resource-constrained, secure, or sandboxed web UIs (especially where scripting needs to be validated or limited, like an ATM)
- embedded UX (such as upgrading markdown with embedded functionality)

## Dogfood is nutritious

[The docs site](https://nucleus.excom.dev) - including the complex bits, like the text editors - was built entirely using this UI stack alone. Due to the declarative design of these technologies, inspecting the document will give you a very strong understanding of the application's composition and features. Open your inspector! Installing [Nucleus DevTools](https://nucleus.excom.dev/packages/nucleus-devtools) will also provide even stronger insight.

The Nucleus Stack is currently being used in production by partnering companies.

## Free & open source

The Nucleus Stack is MIT licensed and will remain free and open source. This is made possible by its contributors and sponsors. [Sponsor](https://github.com/sponsors/excom-dev) · [Contribute](packages/docs-site/support/docs/CONTRIBUTING.md)

## Start here

- [Quick Start - A working page, in five minutes.](https://nucleus.excom.dev/docs/quick_start)
- [Core Concepts - The mental model, in one sitting.](https://nucleus.excom.dev/docs/core_concepts)
- [Using Elements - The NucleusKit catalog and how elements behave.](https://nucleus.excom.dev/docs/using_elements)
- [Orchestrating - Get familiar with Quark.](https://nucleus.excom.dev/docs/orchestrating)
- [Styling - Valence.css themes, tokens, and state-driven CSS.](https://nucleus.excom.dev/docs/styling)
- [Building Views - Structure a real app: routes, views, lazy loading.](https://nucleus.excom.dev/docs/building_views)
- Other Guides - [Business Logic](https://nucleus.excom.dev/docs/business_logic), [Creating Elements](https://nucleus.excom.dev/docs/creating_elements), [Best Practices](https://nucleus.excom.dev/docs/best_practices), [Troubleshooting](https://nucleus.excom.dev/docs/troubleshooting), [Debugging with Agents](https://nucleus.excom.dev/docs/debugging_with_agents)
- [Diving Deeper - The architecture behind it all, for the curious and the skeptical.](https://nucleus.excom.dev/docs/diving_deeper)

## Docs

- **Docs:** https://nucleus.excom.dev
- **For LLMs / agents:** [llms.txt](https://nucleus.excom.dev/llms.txt) (index) and [llms-full.txt](https://nucleus.excom.dev/llms-full.txt) (everything); per-page markdown at `https://nucleus.excom.dev/docs/<guide>.md` and `https://nucleus.excom.dev/<element>.md`
- **Contributing:** [CONTRIBUTING.md](packages/docs-site/support/docs/CONTRIBUTING.md)
