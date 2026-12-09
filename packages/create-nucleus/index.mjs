/**
 * `@excom/create-nucleus`: the `npm create @excom/nucleus` command
 * (`create-nucleus.mjs`) and what it runs, for a tool that scaffolds a
 * project itself.
 */
export { main } from "./src/cli.mjs";
export { scaffold, ScaffoldError, stackVersions, TEMPLATES } from "./src/scaffold.mjs";
