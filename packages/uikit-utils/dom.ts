import { isNumber } from "./common";

export const createElement = (
  tagName,
  props = {},
  children: HTMLElement[] = []
) => {
  const element = document.createElement(tagName);
  Object.entries(props).forEach(([key, value]) => {
    if (key === "attributes") {
      Object.entries(value || {}).forEach(([attrName, attrValue]) => {
        element.setAttribute(attrName, attrValue);
      });
    } else {
      element[key] = value;
    }
  });
  children.forEach((child) => {
    if (typeof child === "string") {
      element.appendChild(document.createTextNode(child));
    } else {
      element.appendChild(child);
    }
  });
  return element;
};

export const getChildren = (element: Element) => {
  const templateChild =
    element.children?.[0] instanceof HTMLTemplateElement
      ? element.children?.[0]
      : null;
  const otherChildren = templateChild
    ? Array.from(element.children).slice(1)
    : Array.from(element.children);
  return {
    templateChild,
    otherChildren,
  };
};

// replaces all children of the element with the new children
// if none are provided, it will remove all children
// if a <template> is the first existing child, it will not
// be removed or replaced
// TODO optimize this function. Very heavy.
export const replaceNonTemplateChildren = (
  element: Element,
  newChildren: Node[] = []
) => {
  let didChangeChildren = false;
  if (newChildren.length > 0) {
    newChildren.forEach((newChild, index) => {
      // have to call getChildren every iteration since children are being mutated in each iteration
      const { otherChildren } = getChildren(element);
      const oldChild = otherChildren[index];
      if (oldChild) {
        if (oldChild !== newChild) {
          if (
            newChild.parentElement === element &&
            newChild instanceof HTMLElement
          ) {
            // if new child is already a sibling of old child, swap it in (placeholder div required to temporarily preserve integrity of childlist)
            // @ts-ignore performance hack - if el is nucleus element, give element a chance to optimize the move
            newChild.replaceWith(document.createElement("div"));
            oldChild.replaceWith(newChild);
            // @ts-ignore
            didChangeChildren = true;
          } else {
            // otherwise, replace old child with new child
            oldChild.replaceWith(newChild);
            didChangeChildren = true;
          }
        } else {
          // if new child is same as old child, do nothing
        }
      } else {
        // if no old child, append new child
        element.appendChild(newChild);
        didChangeChildren = true;
      }
    });
    const { otherChildren } = getChildren(element);
    if (newChildren.length < otherChildren.length) {
      otherChildren.slice(newChildren.length).forEach((oldChild) => {
        // if no new child, but old child exists, remove old child
        oldChild.remove();
        didChangeChildren = true;
      });
    }
  } else {
    // if no new children, remove all existing children
    const { otherChildren } = getChildren(element);
    otherChildren.forEach((oldChild) => {
      oldChild.remove();
      didChangeChildren = true;
    });
  }
  return didChangeChildren;
};

export const selectRef = (scope: Element | Document, _ref: string) => {
  if (scope && _ref) {
    const ref = _ref.trim();
    if (ref === ":previous" && !(scope instanceof Document)) {
      // TODO determine better long-term solution here, and remove this non-standard :previous hack.
      // selecting previous elements using standard CSS selectors doesn't appear compatible with either
      // .querySelector or .closest, since these methods limit the selection scope to either up or down,
      // when a standard CSS "previous sibling selector" would need to do both. Example of such a selector:
      // :has(+ :scope)
      return scope.previousElementSibling;
    }
    return (
      ref.includes(":scope") ? scope : (scope.getRootNode() as Document)
    ).querySelector(ref);
  } else {
    throw new Error(
      "selectRef requires a scope and a ref. Scope must be an Element or Document, and ref must be a string."
    );
  }
};
export const selectRef2 = (scope: Element | Document, _ref: string) => {
  if (scope && _ref) {
    const ref = _ref.trim();
    return scope.querySelector(ref);
  } else {
    throw new Error(
      "selectRef requires a scope and a ref. Scope must be an Element or Document, and ref must be a string."
    );
  }
};

const wrapContent = (content: Node) => {
  const wrapper = document.createElement("div");
  wrapper.appendChild(content);
  return wrapper;
};

export const buildContent = (
  _content: DocumentFragment,
  options?: { skipCloning?: boolean }
) => {
  const content = (
    options?.skipCloning ? _content : document.importNode(_content, true) as Element
  ) as Element;
  const numberOfChildren = content.children?.length;
  return numberOfChildren === 1 ? content.children?.[0] : wrapContent(content);
};

export const selectTemplate = (templateRef: string, scope: Element) => {
  return (
    (selectRef(scope || document.body, templateRef) as HTMLTemplateElement)
      ?.content ?? null
  );
};

const getRootNode = (scope?: Element | Document | null): Document | null => {
  return (scope as any)?.getRootNode?.() ?? document;
};

const getRoot = (root?: string, scope?: Element | null): Element | Document | null => {
  if (!root) return getRootNode(scope) || null;
  if (!scope) return getRootNode(scope)?.querySelector?.(root) || null;
  return scope.closest?.(root) || null;
};

export const _select = (
  _selector: string,
  { root, scope, fn }: { root?: string; scope?: Element; fn: "querySelector" | "querySelectorAll" }
): HTMLElement | HTMLElement[] | null => {
  const _root = getRoot(root, scope);
  if (!_root) return null;
  let selector = _selector;
  let tempAttr = "";
  if (scope && _root !== scope) {
    tempAttr = `n-util-select-id-${Math.random().toString(36).substring(2, 11)}`;
    scope.setAttribute(tempAttr, "");
    selector = selector.replace(/:scope/g, `[${tempAttr}]`);
  }
  // @ts-ignore - index by fn
  const result = (_root as any)[fn](selector);
  if (scope && _root !== scope) {
    scope.removeAttribute(tempAttr);
  }
  return fn === "querySelector" ? (result as HTMLElement | null) : Array.from(result as NodeListOf<HTMLElement>);
};

export const selectOne = (selector: string, opts: { root?: string; scope?: Element } = {}) => {
  return _select(selector, { root: opts.root, scope: opts.scope, fn: "querySelector" }) as HTMLElement | null;
};

export const selectAll = (selector: string, opts: { root?: string; scope?: Element } = {}) => {
  return _select(selector, { root: opts.root, scope: opts.scope, fn: "querySelectorAll" }) as HTMLElement[];
};

export const attributesToEntries = (
  attributes: NamedNodeMap,
  attrNamespace?: string,
  attrFormatter?: (attr: Attr) => [string, string]
): [string, string][] =>
  Object.values(attributes)
    .filter(
      (a) => a?.name && (!attrNamespace || a.name.startsWith(attrNamespace))
    )
    .map((a) =>
      attrFormatter ? attrFormatter(a) : ([a.name, a.value] as [string, string])
    );

export const attributesToObject = (
  attributes: NamedNodeMap,
  attrNamespace?: string,
  attrFormatter?: (attr: Attr) => [string, string]
): Record<string, string> => {
  return Object.fromEntries(
    attributesToEntries(attributes, attrNamespace, attrFormatter)
  );
};
// e.g. "/users/:id" -> "/users/123"
export const bindParamsToString = (
  str: string,
  attrNamespace: string,
  _attributes: NamedNodeMap | Record<string, string>,
  options: { preserveMissing?: boolean } = { preserveMissing: false }
) => {
  const attrs =
    _attributes instanceof NamedNodeMap
      ? attributesToObject(_attributes)
      : _attributes;
  return str.replace(/:([a-zA-Z_-]+)/g, (_, p1) => {
    const attrName = `${attrNamespace ? attrNamespace + "-" : ""}${camelToDash(
      p1
    )}`;
    return attrs[attrName] || (options.preserveMissing ? `:${p1}` : "");
  });
};

type AttrType =
  | typeof Boolean
  | typeof Number
  | typeof String
  | typeof DOMTokenList
  | "boolean"
  | "number"
  | "string"
  | "tokens";
type AttrValue = string | null;
export const Converter = {
  boolean: {
    attr: {
      convert: (attrValue: AttrValue) => (attrValue === null ? false : true),
      isTruthy: (attrValue: AttrValue) => !isNullish(attrValue),
      defaultValue: null,
    },
    prop: {
      convert: (propValue: unknown) =>
        propValue || typeof propValue === "string" ? "" : null,
      isTruthy: (propValue: unknown) => !!propValue,
      defaultValue: false,
    },
  },
  number: {
    attr: {
      convert: (attrValue: AttrValue) => {
        if (["", null].includes(attrValue)) return null;
        const num = Number(attrValue);
        return isNumber(num) ? num : null;
      },
      isTruthy: (attrValue: AttrValue) =>
        !isNullish(attrValue) && attrValue !== "",
      defaultValue: null,
    },
    prop: {
      convert: (propValue: unknown) =>
        isNullish(propValue) || propValue === "" ? null : propValue + "",
      isTruthy: (propValue: unknown) => isNumber(propValue),
      defaultValue: null,
    },
  },
  string: {
    attr: {
      convert: (attrValue: AttrValue) =>
        isNullish(attrValue) ? null : attrValue,
      isTruthy: (attrValue: AttrValue) => !isNullish(attrValue),
      defaultValue: null,
    },
    prop: {
      convert: (propValue: unknown) =>
        isNullish(propValue) ? null : propValue + "",
      isTruthy: (propValue: unknown) => !isNullish(propValue),
      defaultValue: null,
    },
  },
  tokens: {
    attr: {
      convert: (attrValue: AttrValue) => {
        if (isNullish(attrValue)) return null;
        // TODO perhaps polyfill DOMTokenList instead of array?
        // @ts-ignore
        return attrValue
          .split(" ")
          .map((t) => t.trim())
          .filter((t) => t);
      },
      isTruthy: (attrValue: AttrValue) => !isNullish(attrValue),
      defaultValue: null,
    },
    prop: {
      convert: (propValue: unknown) => {
        if (Array.isArray(propValue)) {
          return propValue.filter((v) => !isNullish(v)).join(" ");
        } else {
          return null;
        }
      },
      isTruthy: (propValue: unknown) => Array.isArray(propValue),
      defaultValue: null,
    },
  },
  getAttrName: (propName: string) => camelToDash(propName),
  getPropName: (attrName: string) => dashToCamel(attrName),
  type: <T>(
    type: T
  ): T extends AttrType ? (typeof Converter)["string"] : void => {
    switch (type) {
      case String:
        return Converter.string;
      case Boolean:
        return Converter.boolean;
      case Number:
        return Converter.number;
      case DOMTokenList:
        return Converter.tokens;
      default:
        if (typeof type === "string") {
          return Converter[type];
        } else {
          return undefined;
        }
    }
  },
};

export const setAttr = (
  elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
  name: string,
  value: unknown
) => {
  const shouldRemove = isNullish(value);
  if (elementOrNamedNodeMap instanceof HTMLElement) {
    const element = elementOrNamedNodeMap;
    const oldVal = element.getAttribute(name);
    // condition might be overkill since this is being done in caller setProp
    if (value !== oldVal) {
      element[shouldRemove ? "removeAttribute" : "setAttribute"](
        name,
        value as string
      );
    }
  } else {
    const attributes = elementOrNamedNodeMap;
    if (shouldRemove) {
      attributes.removeNamedItem(name);
    } else {
      let attr = attributes.getNamedItem(name);
      if (value !== attr?.value) {
        if (!attr) {
          attr = document.createAttribute(name);
          attributes.setNamedItem(attr);
        }
        attr.value = value as string;
      }
    }
  }
};

export const getAttr = (
  elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
  name: string
) => {
  if (elementOrNamedNodeMap instanceof HTMLElement) {
    return elementOrNamedNodeMap.getAttribute(name);
  } else {
    const attr = elementOrNamedNodeMap.getNamedItem(name);
    return attr?.value ?? null;
  }
};

export const isNullish = (value: unknown): boolean =>
  [null, undefined].includes(value as any);

export const isPrimitive = (value: unknown): boolean =>
  // @ts-ignore
  ["string", "number", "boolean", "tokens"].includes(value);

export const isPrimitiveConstructor = (value: AttrType | any): boolean =>
  // @ts-ignore
  [String, Number, Boolean, DOMTokenList].includes(value);

export const dashToCamel = (str: string): string =>
  str.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

export const camelToDash = (str: string): string =>
  str.replace(/([A-Z])/g, (g) => `-${g[0].toLowerCase()}`);

type Obj = Record<string, any>;
const bulkConvertVal = (val: unknown) => {
  return Array.isArray(val)
    ? val.length + ""
    : val === true
    ? ""
    : val === false
    ? null
    : isNullish(val)
    ? null
    : val + "";
};

const bulkBuildAttrs = (
  result: Obj,
  key: string,
  value: Obj,
  { prefix, lowerCase }: { prefix?: string; lowerCase?: boolean }
): void => {
  const method = lowerCase ? "toLowerCase" : "toString";
  if (value?.constructor === Object) {
    Object.entries(value).forEach(([k, v]) => {
      result[`${prefix}${key[method]()}-${k}`] = bulkConvertVal(v);
    });
  } else {
    result[`${prefix}${key[method]()}`] = bulkConvertVal(value);
  }
};

export const objToAttrs = (
  obj: Obj,
  options: {
    lowerCase?: boolean;
    prefix?: string;
  } = { lowerCase: true, prefix: "" }
): Obj => {
  const props = {};
  Object.entries(obj).forEach(([key, val]) => {
    bulkBuildAttrs(props, key, val, options);
  });
  return props;
};
