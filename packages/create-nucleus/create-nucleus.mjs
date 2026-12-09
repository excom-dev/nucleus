#!/usr/bin/env node
// `npm create @excom/nucleus [folder] -- [--template <name>]` (`src/cli.mjs`).
import { main } from "./src/cli.mjs";

process.exitCode = await main(process.argv.slice(2));
