// Starts the stand-in API (worker.js in this folder). Its entry,
// /service-worker.js, sits at the site's root because a service worker
// controls only the pages under its own folder.
navigator.serviceWorker?.register("/service-worker.js");
