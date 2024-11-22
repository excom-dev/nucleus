export const TRACKER = new Map();
window.TRACKER = TRACKER;

export const trackerHas = (el?: Node | null, key?: string | null): boolean => {
  return el && key ? !!TRACKER.get(el)?.includes(key) : false;
};

export const trackMutation = (el: Node, key: string, action: "set" | "remove") => {
  if (!TRACKER.has(el) && action === "set") {
    TRACKER.set(el, [key]);
  } else if (action === "set" && !trackerHas(el, key)) {
    TRACKER.get(el).push(key);
  } else if (TRACKER.has(el) && action === "remove") {
    const keys = TRACKER.get(el).filter((k: string) => k !== key);
    if (keys.length === 0) {
      TRACKER.delete(el);
    } else {
      TRACKER.set(el, keys);
    }
  }
};