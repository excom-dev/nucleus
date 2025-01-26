import { EventTrigger } from "./event-trigger";

EventTrigger.define();

export { EventTrigger };

declare global {
  type HTMLEventTriggerElement = typeof EventTrigger.Element;
  interface Window {
    HTMLEventTriggerElement: HTMLEventTriggerElement;
  }
  interface HTMLElementTagNameMap {
    "event-trigger": HTMLEventTriggerElement;
  }
}
export type { HTMLEventTriggerElement };
