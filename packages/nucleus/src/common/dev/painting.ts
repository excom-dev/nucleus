let injectedStyles = false;

const trackMaxPaints = (
  element: HTMLElement,
  possibleMax: number,
  namespace = "q"
) => {
  const existingMax = parseInt(
    element.style.getPropertyValue(`--${namespace}-max-paints`) || "1"
  );
  if (existingMax < possibleMax) {
    element.style.setProperty(`--${namespace}-max-paints`, possibleMax + "");
  }
};

const trackMinPaints = (
  element: HTMLElement,
  possibleMin: number,
  namespace = "q"
) => {
  const existingMin = parseInt(
    element.style.getPropertyValue(`--${namespace}-min-paints`) || "0"
  );
  if (existingMin > possibleMin) {
    element.style.setProperty(`--${namespace}-min-paints`, possibleMin + "");
  }
};

export const incrementNumberOfPaints = (
  element: HTMLElement,
  namespace = "q"
) => {
  const numPaints =
    parseInt(
      element.style.getPropertyValue(`--${namespace}-num-paints`) || "0"
    ) + 1;
  element.style.setProperty(`--${namespace}-num-paints`, numPaints + "");
  trackMaxPaints(document.body, numPaints, namespace);
  trackMinPaints(document.body, numPaints, namespace);
  if (!injectedStyles) {
    document.head.insertAdjacentHTML(
      "beforeend",
      `<style>
        *[style*="--q-num-paints"] {
          --q-hue: calc((1 - ((var(--q-num-paints) - 1) / (var(--q-max-paints) - 1))) * 240);
          --q-color: hsl(var(--q-hue), 100%, 50%);
          display: block;
          /* apply filter */
          /* inset blurred box shadow */
          /* box-shadow: inset 0 0 0 3px hsl(var(--hue), 100%, 50%) !important; */
          background: linear-gradient(transparent 0%, var(--q-color) 3px, var(--q-color) calc(98% - 3px), transparent 100%) !important;
          /* outline: 3px solid hsl(var(--hue), 100%, 50%) !important; */
          &:not(:empty) {
            min-height: -webkit-fill-available;
          }
          &:empty {
            padding: 10px;
          }
        }
        *:not([style*="--q-num-paints"]) {
          background-color: transparent !important;
          /* outline: 3px solid hsl(var(--hue), 100%, 50%) !important; */
        }
      </style>`
    );
    injectedStyles = true;
  }
};

export const appendToAttribute = (
  element: HTMLElement,
  attribute: string,
  value: string
) => {
  const existing = element.getAttribute(attribute);
  element.setAttribute(attribute, existing ? `${existing} ${value}` : value);
};
