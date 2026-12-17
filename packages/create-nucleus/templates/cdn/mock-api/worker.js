/*
 * A stand-in for your server, run as a service worker (/service-worker.js
 * loads this file). It answers the app's /api/todos requests in this browser,
 * shaped like JSONPlaceholder's /todos, and keeps every write in Cache Storage,
 * so a change survives the re-read that follows it. With a server of your own,
 * point the app's URLs at it and delete this folder and /service-worker.js.
 */

/** The list a first visit starts from. */
const SEED = [
  { userId: 1, id: 1, title: "Read the Quick Start", completed: true },
  { userId: 1, id: 2, title: "Change a rule in todo-app.quark", completed: false },
  { userId: 1, id: 3, title: "Restyle a row in todo-app.css", completed: false },
  { userId: 1, id: 4, title: "Swap this stand-in for your own API", completed: false },
];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/** The todos, kept as one JSON document in Cache Storage. */
const cacheStore = (key = "/mock-api/todos.json") => ({
  async read() {
    const stored = await (await caches.open("mock-api")).match(key);
    return stored ? stored.json() : undefined;
  },
  async write(todos) {
    await (await caches.open("mock-api")).put(key, json(todos));
  },
});

/**
 * The API: GET and POST `/api/todos` (GET takes `?_limit=<n>`), GET, PATCH,
 * PUT and DELETE `/api/todos/<id>`. Requests run one at a time, so two quick
 * writes never read the same list.
 */
const todoApi = (store, seed = SEED) => {
  const answer = async (request) => {
    const url = new URL(request.url);
    const match = /^\/api\/todos(?:\/(\d+))?$/.exec(url.pathname);
    if (!match) return json({ message: "not found" }, 404);
    const id = match[1] === undefined ? undefined : Number(match[1]);
    // fetch upper-cases only the standard methods: a form's "patch" stays as written
    const method = request.method.toUpperCase();
    const todos = (await store.read()) ?? structuredClone(seed);
    const body = ["POST", "PATCH", "PUT"].includes(method) ? await request.json().catch(() => ({})) : {};
    const index = todos.findIndex((todo) => todo.id === id);
    const route = id === undefined ? `${method} list` : method;
    if (id !== undefined && index < 0 && route !== "DELETE") return json({ message: "not found" }, 404);
    switch (route) {
      case "GET list": {
        const limit = Number(url.searchParams.get("_limit"));
        return json(limit ? todos.slice(0, limit) : todos);
      }
      case "POST list": {
        const todo = {
          userId: Number(body.userId) || 1,
          id: Math.max(0, ...todos.map((each) => each.id)) + 1,
          title: String(body.title ?? ""),
          completed: Boolean(body.completed),
        };
        await store.write([...todos, todo]);
        return json(todo, 201);
      }
      case "GET":
        return json(todos[index]);
      case "PATCH":
      case "PUT": {
        const todo = route === "PUT" ? { userId: 1, title: "", completed: false, ...body, id } : { ...todos[index], ...body, id };
        await store.write(todos.with(index, todo));
        return json(todo);
      }
      case "DELETE":
        await store.write(todos.filter((todo) => todo.id !== id));
        return json({});
      default:
        return json({ message: "method not allowed" }, 405);
    }
  };
  let queue = Promise.resolve();
  return (request) => {
    const answered = queue.then(() => answer(request));
    queue = answered.catch(() => {});
    return answered;
  };
};

const answer = todoApi(cacheStore());

// Control the page at once, a first visit included, rather than from the next load.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
// register.js asks for it after a hard reload, which loads the page without its worker.
self.addEventListener("message", (event) => {
  if (event.data === "claim") event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", (event) => {
  const { origin, pathname } = new URL(event.request.url);
  if (origin === self.location.origin && pathname.startsWith("/api/")) event.respondWith(answer(event.request));
});

// For a test that loads this file outside a browser.
self.mockApi = { SEED, cacheStore, todoApi };
