import type { Variable, Attribute, Listener } from "./properties";
import type Rule from "./rule";
export type UtilFn = (e: any) => any;

export type Block = Record<string, string | null>;

export type LexedBlocks = Array<string | LexedBlocks>;

export interface Vars {
  [key: string]: any;
}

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
  autoRegister?: boolean;
  properties?: Array<Variable | Attribute | Listener>;
  propertiesToRun?: Array<Variable | Attribute | Listener>;
  isAsyncRun?: boolean;
}

export interface PropertyOptions {
  isFirstRun?: boolean;
}

export interface QuarkArgs {
  host: HTMLElement;
  sheet: string;
  variables?: Vars;
}

export interface ContextSheet {
  host?: HTMLElement;
  plain: string;
  hash: string;
  options: QuarkOptions;
}

export interface ContextFieldValue extends ContextSheet {
  element: TQuarkElement;
  key: string;
  value: string | null;
}

export interface ContextField extends ContextFieldValue {
  newVal: string;
}

export interface ContextValue extends ContextField {}

export type MutationMap = Map<HTMLElement, Set<string>>;
