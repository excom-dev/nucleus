# create-nucleus

Start a Nucleus Stack project with one command: a prerendered app, or the Quick Start's single page.

```bash
npm create @excom/nucleus
```

## Features

- **One command** Asks for a folder and a template, or takes both as flags
- **Prerendered app** Routes, views and a build that prerenders every page, previewed as your host serves it
- **No-build page** The [Quick Start](/docs/quick_start) app: one HTML file, its sheet and its styles, NucleusKit from unpkg, and a stand-in API in a service worker until you have a server
- **Open in StackBlitz** Try either template in the browser before installing anything
- **Current versions** The project gets the newest NucleusKit, nucleus-ssr and vite-plugin-nucleus releases
- **Starts at once** No dependencies of its own to download

## Usage

Name the folder, and the template unless you want `vite`. npm passes flags after `--`; pnpm, yarn and bun need none.

```bash
npm create @excom/nucleus my-app                   # asks for the template
npm create @excom/nucleus my-app -- --template cdn
pnpm create @excom/nucleus my-app --template vite
```

The folder must be missing or empty. Outside a terminal nothing is asked: the folder is `nucleus-app`, the template `vite`. The command ends by printing what to run next, in the package manager that ran it.

### Templates

| Template | First screen | Run it |
| --- | --- | --- |
| `vite` (default) | A header with Home / About, a "Next steps" list the Home view fetches and renders, an About page and a 404 page | `npm install`, then `npm run dev` / `build` / `preview` · [Open in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/vite) |
| `cdn` | The Quick Start's todo list: four todos to tick, rename, add and delete, kept in your browser by the stand-in API in `mock-api/` | Any static server on `localhost` / HTTPS: `npx serve my-app` · [Open in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/cdn) |

Each first screen says which file to edit.

### The vite template

```text
index.html               the shell: a header, <spa-manager>, a <spa-route> per page
shell.css                NucleusKit's styles, then yours
public/views/home/       the Home view (home.html) and its sheet (home.quark)
public/views/about/      the About view
public/views/not-found/  what any other path shows
public/data/links.json   the list the Home view fetches
public/favicon.ico       the tab icon, served at /favicon.ico
vite.config.js           plugins: [nucleus()]
prerender.config.js      the routes nucleus-ssr prerenders
wrangler.jsonc           how preview serves dist/, and how wrangler deploys it
```

- `npm run dev` serves the app: reload after editing a view or sheet; a new `*.html` page at the root needs a restart
- `npm run build` builds into `dist/` with [vite-plugin-nucleus](/packages/vite-plugin-nucleus), then writes every route as a page with [nucleus-ssr](/packages/nucleus-ssr): `index.html`, `about.html`, `404.html`. The browser takes each page over without rendering it again ([Prerendering](/docs/prerendering))
- `npm run preview` serves `dist/` as Cloudflare Workers static assets do; `npx wrangler deploy` publishes it there. Another static host needs `/about` answered by `about.html` and any unknown path by `404.html`
- A new page: its view under `public/views/`, a `<spa-route>` in `index.html`, its path in `routes` of `prerender.config.js`

### From a script

`scaffold()` writes a template without asking, for a test fixture or a tool of your own:

```js
import { scaffold } from "@excom/create-nucleus";

const { dir, files } = scaffold({ dir: "fixtures/app", template: "vite" });
```
