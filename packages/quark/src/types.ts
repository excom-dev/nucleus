import type { Attribute, Listener, Variable } from "./properties";
import type { TQuarkElement } from "./quark-element";
import type { Rule } from "./rule";
export type UtilFn = (e: any) => any;

export type Block = Record<string, string | null>;

export type LexedBlocks = Array<string | LexedBlocks>;

export type Vars = Record<string, any>;

export interface AST {
  type: string;
  value: string;
  children: AST[];
}

export type PaintFn = () => void;

export interface QuarkOptions {
  variables?: Vars;
  observe?: boolean;
  rule?: Rule;
  runId?: string;
  isFirstRun?: boolean;
  properties?: Array<Variable | Attribute | Listener>;
  propertiesToRun?: Array<Variable | Attribute | Listener>;
  isAsyncRun?: boolean;
}

export type QuarkListenerConfig = [
  Node | WeakRef<Node>,
  string,
  (e: CustomEvent) => void,
][];

export interface QuarkArgs {
  host: HTMLElement;
  sheet: string;
  variables?: Vars;
}

export interface ContextSheet {
  host?: HTMLElement;
  hash: string;
  options: QuarkOptions;
}

export interface ContextField extends ContextSheet {
  element: TQuarkElement;
  key: string;
  value: string | null;
}

export type MutationMap = Map<HTMLElement, Set<string>>;

export type ExpressionResult =
  | {
      type: "html";
      value: string;
      after?: () => void;
    }
  | {
      type: "nodes";
      value: Node[];
      after?: () => void;
    }
  | undefined;
