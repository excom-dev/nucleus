import { defineConfig } from "@excom/nucleus-ssr";

// `npm run build` runs `nucleus-ssr prerender.config.js` after `vite build`:
// each route is rendered into dist/ as a page that hydrates in the browser.
export default defineConfig({
  root: "dist",
  origin: "https://example.com", // your production origin
  entry: () => import("@excom/nucleus-kit/server"),
  routes: ["/", "/about"], // index.html, about.html
  notFound: "/404", // 404.html
});
