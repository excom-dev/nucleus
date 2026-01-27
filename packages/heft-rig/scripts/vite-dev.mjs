import { createServer } from "vite";
import { createRigViteConfig } from "./vite-config.mjs";

const packageRoot = process.cwd();
const config = createRigViteConfig({
  mode: "dev",
  root: packageRoot,
  entry: undefined,
});

const server = await createServer(config);
await server.listen();
server.printUrls();
server.bindCLIShortcuts({ print: true });
