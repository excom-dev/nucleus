# Quick Start

One HTML file is enough. No install, no build, no framework.

What follows is our [Todo App example](/examples/todos) with its own look traded for plain Valence.css controls, and one deliberate change — it sorts the list with a built-in module. Open the example to edit any of it live.

Rather start from the files? `npm create @excom/nucleus -- --template cdn` writes this page into a folder, or [open it in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/cdn). A project with routes, a build and prerendered pages is `npm create @excom/nucleus` ([open in StackBlitz](https://stackblitz.com/github/excom-dev/nucleus/tree/main/packages/create-nucleus/templates/vite)); [create-nucleus](/packages/create-nucleus) has both.

## 1. Load NucleusKit

`nucleus-kit` packages the elements, Quark, and Valence.css behind a single import. The page's head loads it; its `<body>` holds a `<main>` for the app and, in step 5, a stand-in for its server.

```html include="../../../create-nucleus/templates/cdn/index.html#head"
```

Want a package manager instead? `npm install @excom/nucleus-kit`, then `import "@excom/nucleus-kit"` and `@import "@excom/nucleus-kit/basic.css"`. Every element is also published independently — any package page covers the slim install.

## 2. The markup

Drop this `<article>` into the `<main>`, and save the sheet and the stylesheet of steps 3 and 4 beside `index.html`. It is the whole app: a provider that fetches, a `<template>` describing one row, and a form per action. No ids, nothing dynamic — every fact arrives later, as an attribute. The rest is presentation: `role="group"` joins the new reminder's field and button into one Valence pill, `class="outline secondary"` picks a quieter Valence button for Delete, and `aria-label` names each control.

```html include="../../../create-nucleus/templates/cdn/index.html#article"
```

[`provider-fetch`](/packages/provider-fetch) does the reading: give it a URL and it fetches right away, publishing the response for the sheet to pick up. It does the writing too: add `listen-for="submit"` and the form inside it is sent over `fetch`, so `method="patch"` and `method="delete"` work where the browser only offers GET and POST. Each row's patch form also saves on `change`, so a ticked box or an edited title goes out at once; a form that is not valid (an empty title) is not sent.

`/api/todos` answers `{ userId, id, title, completed }`, the fields the rules bind: the routes and shape of the public [JSONPlaceholder](https://jsonplaceholder.typicode.com) API, which would answer too but forgets every write. `is-paused` holds the first read until the stand-in API of step 5 is ready; with a server of your own, drop it.

## 3. The rules

A `<quark-sheet>` observes its parent and applies rules to everything inside it. Read it like CSS: *when the provider succeeds, take its body, stamp one `<li>` per todo, and fill each row from the item.*

```quark include="../../../create-nucleus/templates/cdn/todo-app.quark"
```

A handful of declarations carry the entire app. `iterate()` is keyed on `"id"`, so a re-read reuses the rows it already has. Every row's `action` is written from its own item, which is why one `<template>` serves every todo. The `@on` block closes the loop: any form that saves tells the provider to read the list again.

### Calling a module

The one change to the example app's rules is `list.sort-by($todos, "title")`. `@use "quark:list" as list;` imports one of Quark's [built-in modules](/packages/quark/modules), with no file and no fetch, and namespaces its functions under `list`; `sort-by` returns a sorted copy for Quark to render.

Your own module loads the same way (`@use "./utils.js" as utils;`) and should hold the same kind of function: one that receives values as arguments, returns a value for Quark to write, and has no idea a document exists. Querying the DOM and writing to it is the Orchestrator's job, and Quark is already doing it. Reach for a module of your own only when the built-in modules fall short. [Business Logic](/docs/business_logic) covers where that line sits and why calculations belong on this side of it.

## 4. The styling

The first two rules are the interesting ones: CSS selects on the same facts Quark writes, so an error message and a struck-through title need no extra state. The rest lays each todo out as one row; Valence.css styles the controls themselves. The [example](/examples/todos) goes further.

```css include="../../../create-nucleus/templates/cdn/todo-app.css"
```

## 5. A stand-in API

Every write is followed by a re-read, so the app needs a server that keeps what it is sent. Until you have one, three lines and a `mock-api/` folder stand in: a service worker that answers `/api/todos` in this browser and keeps every write in Cache Storage. It is the page's only JavaScript and no part of the app — point the URLs at your server, then delete `mock-api/` and `service-worker.js`.

```html include="../../../create-nucleus/templates/cdn/index.html#mock"
```

`register.js` starts the worker, and asks it to take the page back after a hard reload, which loads without it. Its entry, `service-worker.js`, sits at the site's root, because a service worker controls only the pages under its own folder; `mock-api/worker.js` holds the routes (list, add, update, delete) and the todos a first visit starts from. Until the worker controls the page, a moment after a first visit or a hard reload, a request to `/api/todos` would reach the file server instead, so the stand-in's own sheet lifts the list's `is-paused` only then, from what [`service-worker`](/packages/service-worker) reports:

```quark include="../../../create-nucleus/templates/cdn/mock-api/mock-api.quark"
```

A service worker runs on `localhost` or HTTPS only: serve the folder (`npx serve`) rather than opening the file.

## 6. What you will see

Four todos from the stand-in's seed, sorted by title. Every action writes, re-reads and keeps its result:

- **Check off a todo** and it PATCHes, re-reads, and stays checked.
- **Add a todo** and it POSTs, re-reads, and the new row takes its place in title order.
- **Delete a todo** and it DELETEs, re-reads, and the row is gone.

Reload and your changes are still there; clear the site's data to start from the seed again.

## What to try

- Tick a todo, then watch the network panel: one PATCH, one GET, both answered by the service worker.
- Add "Write tests" and watch it take its place in the list.
- Reverse the order with `list.sort-by($todos, "title", "desc")`.
- Add `?_limit=2` to `api-url` to render two rows, and note that nothing else has to change.

## What just happened

- **Elements** owned their own behavior and reported state through attributes such as `is-success`.
- **The document** held every fact the app knows.
- **Quark** observed that state and cascadingly updated it in response.

That loop is the entire architecture. [Core Concepts](/docs/core_concepts) walks through it in one sitting.

## Next steps

- [Quick Start - A working page, in five minutes.](/docs/quick_start)
- [Core Concepts - The mental model, in one sitting.](/docs/core_concepts)
- [Using Elements - The NucleusKit catalog and how elements behave.](/docs/using_elements)
- [Orchestrating - Get familiar with Quark.](/docs/orchestrating)
- [Styling - Valence.css themes, tokens, and state-driven CSS.](/docs/styling)
- [Building Views - Structure a real app: routes, views, lazy loading.](/docs/building_views)
- Other Guides - [Business Logic](/docs/business_logic), [Creating Elements](/docs/creating_elements), [Best Practices](/docs/best_practices), [Troubleshooting](/docs/troubleshooting), [Debugging with Agents](/docs/debugging_with_agents)
- [Diving Deeper - The architecture behind it all, for the curious and the skeptical.](/docs/diving_deeper)
