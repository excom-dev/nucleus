import { EventTrigger } from "./event-trigger";

EventTrigger.define();

export { EventTrigger };

declare global {
  type TEventTriggerElement = typeof EventTrigger.CustomElement;
  interface HTMLEventTriggerElement extends TEventTriggerElement {}
  interface Window {
    HTMLEventTriggerElement: HTMLEventTriggerElement;
  }
  interface HTMLElementTagNameMap {
    "event-trigger": HTMLEventTriggerElement;
  }
}
export type { HTMLEventTriggerElement };
