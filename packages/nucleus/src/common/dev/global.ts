// @ts-nocheck

window.getElementProps = (element: Element) =>
  Object.fromEntries(
    Object.keys(element._n_.internalConstructor.config.props).map((key) => [
      key,
      element[key],
    ])
  );

window.debugElement = (element: Element) => ({
  props: window.getElementProps(element),
  ...element._n_.debug,
});
