import { EventTrigger } from "./event-trigger";

EventTrigger.define();

export { EventTrigger };

type T_HTMLEventTriggerElement = typeof EventTrigger.CustomElement;
declare global {
  interface HTMLEventTriggerElement extends T_HTMLEventTriggerElement {}
  interface Window {
    HTMLEventTriggerElement: HTMLEventTriggerElement;
  }
  interface HTMLElementTagNameMap {
    "event-trigger": HTMLEventTriggerElement;
  }
}
export type { HTMLEventTriggerElement };
