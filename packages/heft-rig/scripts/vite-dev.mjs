import { createServer } from "vite";
import { createRigViteConfig } from "./vite-config.mjs";
import path from "node:path";

const packageRoot = process.cwd();
const indexHtmlPath = path.resolve(packageRoot, "support/demos/index.html");

const config = await createRigViteConfig({
  mode: "dev",
  root: path.resolve(packageRoot, "support/demos"),
  entry: indexHtmlPath,
});

const server = await createServer(config);
await server.listen();
server.printUrls();
server.bindCLIShortcuts({ print: true });
