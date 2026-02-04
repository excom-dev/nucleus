// Ensure DOMTokenList is available before any modules are imported
if (typeof globalThis !== "undefined" && !globalThis.DOMTokenList) {
  (globalThis as any).DOMTokenList = class DOMTokenList {
    constructor() {}
    get length() { return 0; }
    item() { return null; }
    contains() { return false; }
    add() {}
    remove() {}
    toggle() { return false; }
    replace() { return false; }
    valueOf() { return ""; }
    toString() { return ""; }
  };
}

if (typeof globalThis !== "undefined" && !globalThis.ServiceWorkerContainer) {
  (globalThis as any).ServiceWorkerContainer = class {};
}