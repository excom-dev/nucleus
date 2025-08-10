import { camelToDash, isNullish, isNumber } from "./utils";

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

export const attrToProp = (value: string | null, type: AttrType) => {
  switch (type) {
    case "boolean":
      if (value === null) return false;
      else return true;
    case "number":
      if (["", null].includes(value)) return null;
      else {
        const num = Number(value);
        return isNumber(num) ? num : null;
      }
    case "string":
      if (["", null].includes(value)) return null;
      else return `${value}`;
    case "tokens":
      if (["", null].includes(value)) return [];
      // TODO perhaps polyfill DOMTokenList instead of array?
      // @ts-ignore
      return value
        .split(" ")
        .map((t) => t.trim())
        .filter((t) => t);
    default:
      if (value === null) return null;
      else return value;
  }
};

export const propToAttr = (value: unknown, type: AttrType) => {
  switch (type) {
    case "boolean":
      return value || typeof value === "string" ? "" : null;
    case "number":
      return isNullish(value) ? null : value + "";
    case "string":
      return isNullish(value) || value === "" ? null : value;
    case "tokens":
      if (Array.isArray(value)) {
        const v = value.filter((v) => v !== "" && !isNullish(v)).join(" ");
        return v ? v : null;
      } else {
        return null;
      }
    default:
      // else remove attribute
      return null;
  }
};

export const propIsTruthy = (value: unknown, type: AttrType): boolean => {
  switch (type) {
    case "boolean":
      return !!value;
    case "number":
      return !isNullish(value);
    case "string":
      return !isNullish(value) && value !== "";
    case "tokens":
      return Array.isArray(value);
    default:
      return !isNullish(value);
  }
};

export const setAttrFromValue = (
  element: HTMLElement,
  name: string,
  propValue: unknown,
  type: AttrType
) => {
  const attrValue = propToAttr(propValue, type);
  const shouldRemove = isNullish(attrValue);
  const oldVal = element.getAttribute(name);
  // condition might be overkill since this is being done in caller setProp
  if (attrValue !== oldVal) {
    element[shouldRemove ? "removeAttribute" : "setAttribute"](
      name,
      attrValue as string
    );
  }
};
