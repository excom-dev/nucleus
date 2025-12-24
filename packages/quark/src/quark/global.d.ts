declare module "object-hash" {
  const hashObject: any;
  export default hashObject;
}

declare module "scss-parser" {
  export function parse(input: string): any;
}

declare module "@excom-dev/common" {
  // Minimal typings to satisfy imports during build.
  export const isNullish: any;
  export const tc: any;
  export const isNumber: any;
  export const LogManager: any;
  export const QuarkLogger: any;
  export const isPojo: any;
  export const objToAttrs: any;
  export const Queue: any;
  export const replaceNonTemplateChildren: any;
  export const getChildren: any;
  export const isPrimitive: any;
  export const resolveTemplateContent: any;
  export default any;
}


interface Window {
  Quark?: {
    sheets?: any[];
    [key: string]: any;
  };
  [key: string]: any;
}

interface ImportMeta {
  env?: Record<string, string | boolean | undefined>;
}
