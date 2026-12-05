import { vi } from "@excom/nucleus-test";

export type FakeObserver = {
  callback: IntersectionObserverCallback;
  options: IntersectionObserverInit;
  targets: Element[];
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  /** Report one entry to the callback, as the browser would. */
  report: (isIntersecting: boolean, intersectionRatio?: number) => void;
};

export const fakes: FakeObserver[] = [];

export const lastFake = () => fakes[fakes.length - 1];

export const resetFakes = () => {
  fakes.length = 0;
  vi.unstubAllGlobals();
};

/** Stub `globalThis.IntersectionObserver`; each instance lands in `fakes`. */
export const stubIntersectionObserver = () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(
        callback: IntersectionObserverCallback,
        options: IntersectionObserverInit = {}
      ) {
        const fake: FakeObserver = {
          callback,
          options,
          targets: [],
          observe: vi.fn((target: Element) => {
            fake.targets.push(target);
          }),
          disconnect: vi.fn(),
          report: (isIntersecting, intersectionRatio = isIntersecting ? 1 : 0) =>
            callback(
              [
                {
                  isIntersecting,
                  intersectionRatio,
                  time: 42,
                  target: fake.targets[0],
                } as IntersectionObserverEntry,
              ],
              this as unknown as IntersectionObserver
            ),
        };
        fakes.push(fake);
        return Object.assign(this, {
          observe: fake.observe,
          disconnect: fake.disconnect,
        });
      }
    }
  );
};
