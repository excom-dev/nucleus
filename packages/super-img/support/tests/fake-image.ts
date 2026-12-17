/** happy-dom never loads images: stub what a browser reports, then fire. */
export const stub = (
  img: HTMLImageElement,
  complete: boolean,
  width = 0,
  height = 0
) =>
  Object.defineProperties(img, {
    complete: { configurable: true, get: () => complete },
    naturalWidth: { configurable: true, get: () => width },
    naturalHeight: { configurable: true, get: () => height },
  });

export const load = (img: HTMLImageElement, width = 320, height = 200) => {
  stub(img, true, width, height);
  img.dispatchEvent(new Event("load"));
};

export const fail = (img: HTMLImageElement) => {
  stub(img, true);
  img.dispatchEvent(new Event("error"));
};

/** Sets an `<input type="file">`'s files and fires `change`. */
export const pick = (input: HTMLInputElement, files: File[]) => {
  Object.defineProperty(input, "files", { configurable: true, value: files });
  input.dispatchEvent(new Event("change", { bubbles: true }));
};

/** Promise settlements, observer records and command handlers. */
export const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
