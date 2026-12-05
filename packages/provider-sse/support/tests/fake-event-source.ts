import { vi } from "@excom/nucleus-test";

/** Stand-in for `EventSource` (happy-dom has none); the test drives it. */
export class FakeEventSource extends EventTarget {
  static instances: FakeEventSource[] = [];
  readyState = 0;
  close = vi.fn(() => {
    this.readyState = 2;
  });
  constructor(
    public url: string,
    public init: EventSourceInit = {},
  ) {
    super();
    FakeEventSource.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }
  fail(readyState: number) {
    this.readyState = readyState;
    this.dispatchEvent(new Event("error"));
  }
  send(data: string, type = "message", lastEventId = "") {
    this.dispatchEvent(new MessageEvent(type, { data, lastEventId }));
  }
}
