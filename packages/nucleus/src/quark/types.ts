export type UtilFn = (e: any) => any;

export interface QuarkHtmlElement extends HTMLElement {
  __quark_listeners__?: {
    [hash: string]: {
      [eventType: string]: Set<UtilFn>;
    };
  };
  __quark_item?: any;
  __quark_index?: any;
}

export type Block = Record<string, string | null>;

export interface Vars {
  [key: string]: any;
}

export interface Rule {
  selector: string;
  block: Block;
  variables: Vars;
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
}

export interface QuarkArgs {
  host: HTMLElement;
  sheet: string;
  variables?: Vars;
}

export interface ContextSheet {
  host: HTMLElement;
  plain: string;
  hash: string;
  options: QuarkOptions;
}

export interface ContextFieldValue extends ContextSheet {
  element: QuarkHtmlElement;
  key: string;
  value: string | null;
}

export interface ContextField extends ContextFieldValue {
  isNull: boolean;
  oldVal: string | null;
  newVal: string;
}

export interface ContextValue extends ContextField {}
