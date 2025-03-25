import { QuarkElement } from "./QuarkElement";

export const setListener = ({ element, hash, eventType, fnList, options }) => {
  QuarkElement.setListener(element, hash, eventType, fnList, options);
};
