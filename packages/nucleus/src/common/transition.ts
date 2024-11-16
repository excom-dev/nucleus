// @ts-ignore
const prefersReducedMotion = window.matchMedia?.(`(prefers-reduced-motion: reduce)`) === true || window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches === true;

function transitionHelper({
  skipTransition = false,
  classNames = "",
  updateDOM,
}) {
  if (skipTransition || prefersReducedMotion || !document.startViewTransition) {
    const updateCallbackDone = Promise.resolve(updateDOM()).then(
      () => undefined
    );
    return {
      ready: Promise.reject(`View transitions ${skipTransition ? "disabled" : "not supported"}`),
      domUpdated: updateCallbackDone,
      updateCallbackDone,
      finished: updateCallbackDone,
    };
  }

  const classNamesArray = classNames.split(/\s+/g).filter(Boolean);
  document.documentElement.classList.add(...classNamesArray);

  const transition = document.startViewTransition(updateDOM);
  transition.finished.finally(() =>
    document.documentElement.classList.remove(...classNamesArray)
  );

  return transition;
}

export const Transition = {
  // state
  firstLoad: true,
  // steps
  unrender: null,
  render: null,
  renderOpts: {},
  resetSteps() {
    this.unrender = null;
    this.render = null;
    this.renderOpts = {}
  },
  // promise
  resolve: null,
  reject: null,
  promise: null,
  resetPromise() {
    this.resolve = null;
    this.reject = null;
    this.promise = new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
  },
  // transition
  queue(
    step,
    callback,
    opts: { skipTransition?: boolean; classNames?: string } = {}
  ) {
    this[step] = callback;
    if (step === 'render') {
        this.renderOpts = opts
    }
    const { render, unrender, promise } = this;
    if (render && unrender) {
      try {
        const transaction = transitionHelper({
          updateDOM() {
            unrender();
            render();
          },
          ...this.renderOpts,
        });
        this.resolve(transaction);
      } catch (e) {
        this.reject(e);
      } finally {
        this.resetSteps();
        this.resetPromise();
      }
    }
    return promise;
  },
  // init
  init() {
    this.firstLoad = true;
    this.resetPromise();
    this.resetSteps();
  },
};
