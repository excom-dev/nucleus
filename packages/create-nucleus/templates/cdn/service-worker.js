// The stand-in API's worker (mock-api/). It must load from the site's root:
// a service worker controls only the pages under its own folder.
importScripts("/mock-api/worker.js");
