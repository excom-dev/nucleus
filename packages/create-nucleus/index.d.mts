import type { Readable, Writable } from "node:stream";

/** The templates, by name: what each one starts. The first (`vite`) is the default. */
export declare const TEMPLATES: { readonly vite: string; readonly cdn: string };

/** A mistake the person can fix (an unknown template, a folder that is not empty). */
export declare class ScaffoldError extends Error {}

/** What `scaffold()` wrote. */
export interface Scaffolded {
  /** The project folder, absolute. */
  dir: string;
  /** Its package name, from the folder's name. */
  name: string;
  template: string;
  /** The files written, relative to `dir`, with `/`. */
  files: string[];
}

/**
 * Writes a template into `dir`, which must be missing, empty or hold only a
 * `.git`. `versions` (package name → range) replaces `latest` in the
 * template's `package.json`; it defaults to `stackVersions()`.
 */
export declare function scaffold(options: {
  dir: string;
  template?: keyof typeof TEMPLATES;
  versions?: Record<string, string>;
}): Scaffolded;

/** The NucleusKit, nucleus-ssr and vite-plugin-nucleus ranges this package was published with. */
export declare function stackVersions(packageRoot?: string): Record<string, string>;

/** Runs the command with `args` (`process.argv.slice(2)`) and resolves its exit code. */
export declare function main(
  args: string[],
  io?: {
    stdin?: Readable & { isTTY?: boolean };
    stdout?: Writable & { isTTY?: boolean };
    stderr?: Writable;
    env?: Record<string, string | undefined>;
    version?: string;
  },
): Promise<number>;
