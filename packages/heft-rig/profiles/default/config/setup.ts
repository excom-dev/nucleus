(globalThis as any).DOMTokenList = class {};

(globalThis as any).ServiceWorkerContainer = class {};

HTMLElement.prototype.checkVisibility = function () {
  return true;
};