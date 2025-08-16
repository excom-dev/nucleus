import { isNumber } from "./utils";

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
    ? [...element.children].slice(1)
    : [...element.children];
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
      // @ts-ignore
      const isNucleusElement = !!element?._n_?.internalConstructor;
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
            if (isNucleusElement) newChild.isMoving = true;
            newChild.replaceWith(document.createElement("div"));
            oldChild.replaceWith(newChild);
            // @ts-ignore
            if (isNucleusElement) newChild.isMoving = false;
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
    options?.skipCloning ? _content : _content.cloneNode(true)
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

type AttrType = "boolean" | "number" | "string" | "tokens" | any;
type AttrValue = string | null;
export const Converter = {
  boolean: {
    serialize: (propValue: any) =>
      propValue || typeof propValue === "string" ? "" : null,
    deserialize: (attrValue: AttrValue) => (attrValue === null ? false : true),
    isTruthy: (propValue: any) => !!propValue,
    setAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string,
      propValue: unknown
    ) => {
      setAttr(
        elementOrNamedNodeMap,
        name,
        Converter.boolean.serialize(propValue)
      );
    },
    getAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string
    ) => {
      return Converter.boolean.deserialize(
        getAttr(elementOrNamedNodeMap, name)
      );
    },
    defaultValue: false,
  },
  number: {
    serialize: (propValue: any) =>
      isNullish(propValue) ? null : propValue + "",
    deserialize: (attrValue: AttrValue) => {
      if (["", null].includes(attrValue)) return null;
      const num = Number(attrValue);
      return isNumber(num) ? num : null;
    },
    isTruthy: (propValue: any) => !isNullish(propValue),
    setAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string,
      propValue: unknown
    ) => {
      setAttr(
        elementOrNamedNodeMap,
        name,
        Converter.number.serialize(propValue)
      );
    },
    getAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string
    ) => {
      return Converter.number.deserialize(getAttr(elementOrNamedNodeMap, name));
    },
    defaultValue: null,
  },
  string: {
    serialize: (propValue: any) =>
      isNullish(propValue) || propValue === "" ? null : propValue,
    deserialize: (attrValue: AttrValue) =>
      ["", null].includes(attrValue) ? null : attrValue,
    isTruthy: (propValue: any) => !isNullish(propValue) && propValue !== "",
    setAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string,
      propValue: unknown
    ) => {
      setAttr(
        elementOrNamedNodeMap,
        name,
        Converter.string.serialize(propValue)
      );
    },
    getAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string
    ) => {
      return Converter.string.deserialize(getAttr(elementOrNamedNodeMap, name));
    },
    defaultValue: null,
  },
  tokens: {
    serialize: (propValue: any) => {
      if (Array.isArray(propValue)) {
        const v = propValue.filter((v) => v !== "" && !isNullish(v)).join(" ");
        return v ? v : null;
      } else {
        return null;
      }
    },
    deserialize: (attrValue: AttrValue) => {
      if (["", null].includes(attrValue)) return [];
      // TODO perhaps polyfill DOMTokenList instead of array?
      // @ts-ignore
      return attrValue
        .split(" ")
        .map((t) => t.trim())
        .filter((t) => t);
    },
    isTruthy: (propValue: any) => Array.isArray(propValue),
    setAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string,
      propValue: unknown
    ) => {
      setAttr(
        elementOrNamedNodeMap,
        name,
        Converter.tokens.serialize(propValue)
      );
    },
    getAttr: (
      elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
      name: string
    ) => {
      return Converter.tokens.deserialize(getAttr(elementOrNamedNodeMap, name));
    },
    defaultValue: [],
  },
  prop: {
    // do not serialize
    serialize: (_: any) => null,
    deserialize: (attrValue: AttrValue) =>
      attrValue === null ? null : attrValue,
    isTruthy: (propValue: any) => !isNullish(propValue),
    setAttr: (_: HTMLElement | NamedNodeMap, name: string, ___: unknown) => {
      throw new Error("Cannot set prop as attribute: " + name);
    },
    getAttr: (_: HTMLElement | NamedNodeMap, name: string) => {
      throw new Error("Cannot get prop as attribute: " + name);
    },
    defaultValue: null,
  },
  getAttrName: (propName: string) => camelToDash(propName),
  getPropName: (attrName: string) => dashToCamel(attrName),
  type: (type: AttrType) => {
    return Converter[type] || Converter.prop;
  },
};

export const setAttr = (
  elementOrNamedNodeMap: HTMLElement | NamedNodeMap,
  name: string,
  attrValue: unknown
) => {
  // TODO istruthy
  const shouldRemove = isNullish(attrValue);
  if (elementOrNamedNodeMap instanceof HTMLElement) {
    const element = elementOrNamedNodeMap;
    const oldVal = element.getAttribute(name);
    // condition might be overkill since this is being done in caller setProp
    if (attrValue !== oldVal) {
      element[shouldRemove ? "removeAttribute" : "setAttribute"](
        name,
        attrValue as string
      );
    }
  } else {
    const attributes = elementOrNamedNodeMap;
    if (shouldRemove) {
      attributes.removeNamedItem(name);
    } else {
      let attr = attributes.getNamedItem(name);
      if (attrValue !== attr?.value) {
        if (!attr) {
          attr = document.createAttribute(name);
          attributes.setNamedItem(attr);
        }
        attr.value = attrValue as string;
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
