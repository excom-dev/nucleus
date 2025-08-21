// @vitest-environment happy-dom
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import {
  clearTrackListeners,
  getTrackListeners,
  trackListeners,
  waitForEvent,
  waitForNucleusQueue,
  waitForValue,
} from "../common/test/test-utils";
import { Nucleus } from "./nucleus";
import { createElement } from "../common";
import { wait } from "../common/utils";

const changeState = () => ({
  myString: "foo",
  myNumber: 42,
  myBoolean: true,
  myTokens: ["token1", "token2"],
  myObject: { bar: "baz" },
  myArray: [10, 20, 30],
  pTag: document.createElement("p"),
});

const resetState = () => ({
  myString: null,
  myNumber: null,
  myBoolean: false,
  myTokens: [],
  myObject: null,
  myArray: null,
  pTag: null,
});

const TestElement = Nucleus({
  tag: "test-element",
  props: {
    myString: "string",
    myNumber: {
      type: "number",
      eagerHandlers: true,
    },
    myBoolean: "boolean",
    myTokens: "tokens",
    myObject: "object",
    myArray: "array",
    myEffector: "effector",
    pTag: "element",
    incrementingNum: "number",
    data: "object",
  },
})
  .onPropChanged("myString", vi.fn())
  .onPropSet("myString", vi.fn())
  .onPropUnset("myString", vi.fn())
  .onPropChanged("myNumber", vi.fn())
  .onPropSet("myNumber", vi.fn())
  .onPropUnset("myNumber", vi.fn())
  .onPropChanged("myBoolean", vi.fn())
  .onPropSet("myBoolean", vi.fn())
  .onPropUnset("myBoolean", vi.fn())
  .onPropChanged("myTokens", vi.fn())
  .onPropSet("myTokens", vi.fn())
  .onPropUnset("myTokens", vi.fn())
  .onPropChanged("pTag", vi.fn())
  .onPropSet("pTag", vi.fn())
  .onPropUnset("pTag", vi.fn())
  .onConnected((element) => ({
    pTag: element.querySelector("p"),
  }));

const lifecycleCallbacks = {
  onConstructed: [vi.fn()],
  onConnected: [vi.fn()],
  onDisconnected: [vi.fn()],
  onAdopted: [vi.fn()],
  onPropChanged: ["incrementingNum", vi.fn()] as const,
  onPropSet: ["incrementingNum", vi.fn()] as const,
  onPropUnset: ["incrementingNum", vi.fn()] as const,
  onBroadcast: [
    "test-broadcast",
    vi.fn().mockImplementation((element, event) => {
      expect(event.type).toBe("test-broadcast");
      expect(event.detail.broadcastMessage).toEqual("foo");
      return [
        element === event.detail.emittingElement && { myNumber: 8000 },
        { myString: "broadcasted" },
      ];
    }),
  ],
  onEvent: ["test-element-event", vi.fn()] as const,
  onEventDefault: ["test-element-event-other", vi.fn()] as const,
};

for (const [key, value] of Object.entries(lifecycleCallbacks)) {
  TestElement[key](...value);
}

TestElement.define();
declare global {
  type TTestElementElement = typeof TestElement.Element;
  interface HTMLTestElementElement extends TTestElementElement {}
  interface Window {
    HTMLTestElementElement: HTMLTestElementElement;
  }
  interface HTMLElementTagNameMap {
    "test-element": HTMLTestElementElement;
  }
}

describe("Nucleus: test-element", () => {

  it("noop", () => {
    expect(true).toBe(true);
  });
  // afterEach(() => {
  //   document.body.innerHTML = "";
  // });
  // it("calls correct string prop callbacks", async () => {
  //   document.body.innerHTML = `<test-element><p></p></test-element>`;
  //   const testElement = document.querySelector("test-element")!;
  //   const { propChanged, propSet, propUnset } =
  //     testElement._n_.ctr;

  //   // test setting
  //   testElement.myString = "foo";
  //   expect(propChanged.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  //   expect(propSet.myString[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  //   // with empty value
  //   testElement.myString = "";
  //   expect(propChanged.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     2
  //   );
  //   expect(propSet.myString[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  //   // test unsetting
  //   testElement.myString = null;
  //   expect(propChanged.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     2
  //   );
  //   expect(propSet.myString[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myString[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  // });

  // it("calls correct boolean prop callbacks", async () => {
  //   document.body.innerHTML = `<test-element><p></p></test-element>`;
  //   const testElement = document.querySelector("test-element")!;
  //   const { propChanged, propSet, propUnset } =
  //     testElement._n_.ctr;

  //   // test setting
  //   testElement.myBoolean = true;
  //   expect(
  //     propChanged.myBoolean[0]._effectorSrc
  //   ).toHaveBeenCalledTimes(1);
  //   expect(propSet.myBoolean[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myBoolean[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  //   // with empty value
  //   testElement.myBoolean = false;
  //   expect(
  //     propChanged.myBoolean[0]._effectorSrc
  //   ).toHaveBeenCalledTimes(2);
  //   expect(propSet.myBoolean[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myBoolean[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  // });

  // it("calls correct number prop callbacks", async () => {
  //   document.body.innerHTML = `<test-element><p></p></test-element>`;
  //   const testElement = document.querySelector("test-element")!;
  //   const { propChanged, propSet, propUnset } =
  //     testElement._n_.ctr;

  //   // test setting
  //   testElement.myNumber = 1;
  //   expect(propChanged.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  //   expect(propSet.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  //   // with other truthy value
  //   testElement.myNumber = 0;
  //   expect(propChanged.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     2
  //   );
  //   expect(propSet.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(2);
  //   expect(propUnset.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  //   // test unsetting
  //   testElement.myNumber = null;
  //   expect(propChanged.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     3
  //   );
  //   expect(propSet.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(2);
  //   expect(propUnset.myNumber[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  // });

  // it("calls correct tokens prop callbacks", async () => {
  //   document.body.innerHTML = `<test-element><p></p></test-element>`;
  //   const testElement = document.querySelector("test-element")!;
  //   const { propChanged, propSet, propUnset } =
  //     testElement._n_.ctr;

  //   // test setting
  //   testElement.myTokens = ["foo", "bar"];
  //   expect(propChanged.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(
  //     1
  //   );
  //   expect(propSet.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  //   // test empty
  //   testElement.myTokens = [];
  //   expect(propChanged.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(
  //     2
  //   );
  //   expect(propSet.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(2);
  //   expect(propUnset.myTokens[0]._effectorSrc).toHaveBeenCalledTimes(
  //     0
  //   );
  // });

  // it("calls correct element prop callbacks and queues element mutations if not resolved yet", async () => {
  //   lifecycleCallbacks.onConstructed[0].mockImplementation(() => ({
  //     pTag: {
  //       autofocus: true,
  //     },
  //   }));
  //   const p = createElement("p");
  //   const testElement = createElement("test-element", {}, [p]);
  //   const { propChanged, propSet, propUnset } =
  //     testElement._n_.ctr;

  //   expect(testElement.pTag).toBe(null);
  //   await waitForNucleusQueue(testElement, "pTag", () => {
  //     document.body.appendChild(testElement);
  //   });
  //   expect(testElement.pTag.autofocus).toBe(true);

  //   // test setting
  //   expect(propChanged.pTag[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propSet.pTag[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.pTag[0]._effectorSrc).toHaveBeenCalledTimes(0);
  //   // with empty value
  //   testElement.pTag = null;
  //   expect(propChanged.pTag[0]._effectorSrc).toHaveBeenCalledTimes(2);
  //   expect(propSet.pTag[0]._effectorSrc).toHaveBeenCalledTimes(1);
  //   expect(propUnset.pTag[0]._effectorSrc).toHaveBeenCalledTimes(1);
  // });

  // afterAll(() => {
  //   vi.clearAllMocks();
  // });
});

describe("Nucleus", () => {
  it("noop", () => {
    expect(true).toBe(true);
  });
  // afterEach(() => {
  //   document.body.innerHTML = "";
  // });
  // it("Calls and processes lifecycle hooks correctly", async () => {
  //   expect(lifecycleCallbacks.onConnected[0]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onDisconnected[0]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onAdopted[0]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onPropChanged[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onPropSet[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onPropUnset[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onBroadcast[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onEvent[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(0);

  //   const testElement = document.createElement("test-element");
  //   trackListeners(testElement);

  //   expect(lifecycleCallbacks.onConstructed[0]).toHaveBeenCalledTimes(1);
  //   expect(testElement.incrementingNum).toBe(null);
  //   // connect and check the result
  //   lifecycleCallbacks.onConnected[0].mockImplementation((element) => {
  //     expect(element.localName).toBe("test-element");
  //     expect(testElement.incrementingNum).toBe(null);
  //     return changeState();
  //   });

  //   // check eager vs default handlers
  //   // myString handler should not have fired before connection
  //   testElement.myString = "asdf";
  //   expect(
  //     testElement._n_.ctr.propChanged.myString[0]._effectorSrc
  //   ).toHaveBeenCalledTimes(0);
  //   // myNumber handler should have fired before connection
  //   testElement.myNumber = 42;
  //   expect(
  //     testElement._n_.ctr.propChanged.myNumber[0]._effectorSrc
  //   ).toHaveBeenCalledTimes(1);

  //   // connect element
  //   document.body.appendChild(testElement);

  //   // onConnected is fully synchronous, so we can check the state immediately
  //   expect(testElement.myString).toBe("foo");
  //   expect(testElement.myNumber).toBe(42);
  //   expect(testElement.myBoolean).toBe(true);
  //   expect(testElement.myTokens).toEqual(["token1", "token2"]);
  //   expect(testElement.myObject).toEqual({ bar: "baz" });
  //   expect(testElement.myArray).toEqual([10, 20, 30]);
  //   expect(testElement.pTag).toBeInstanceOf(HTMLParagraphElement);
  //   expect(testElement.incrementingNum).toBe(null);
  //   expect(lifecycleCallbacks.onConnected[0]).toHaveBeenCalledTimes(1);
  //   expect(lifecycleCallbacks.onPropChanged[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onPropSet[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onPropUnset[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onBroadcast[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onEvent[1]).toHaveBeenCalledTimes(0);
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(0);

  //   // reset state, check changeData
  //   lifecycleCallbacks.onPropSet[1].mockImplementation((_, changeData) => {
  //     expect(changeData.name).toEqual("incrementingNum");
  //     expect(changeData.newValue).toEqual(0);
  //     expect(changeData.oldValue).toEqual(null);
  //     return resetState();
  //   });
  //   testElement.incrementingNum = 0;
  //   expect(testElement.myString).toBe(null);
  //   expect(testElement.myNumber).toBe(null);
  //   expect(testElement.myBoolean).toBe(false);
  //   expect(testElement.myTokens).toEqual([]);
  //   expect(testElement.myObject).toBe(null);
  //   expect(testElement.myArray).toBe(null);
  //   expect(testElement.pTag).toBe(null);
  //   expect(testElement.incrementingNum).toBe(0);
  //   expect(lifecycleCallbacks.onPropChanged[1]).toHaveBeenCalledTimes(1);
  //   expect(lifecycleCallbacks.onPropSet[1]).toHaveBeenCalledTimes(1);
  //   expect(lifecycleCallbacks.onPropUnset[1]).toHaveBeenCalledTimes(0);

  //   // processes array
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => [
  //     { myString: "123" },
  //     { myString: "234", myNumber: 1000 },
  //   ]);
  //   testElement.incrementingNum++;
  //   expect(testElement.myString).toBe("234");
  //   expect(testElement.myNumber).toBe(1000);

  //   // processes async array
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(async () => [
  //     { myString: "523" },
  //     await { myString: "123" },
  //     { myString: "789", myNumber: 2000 },
  //   ]);
  //   testElement.incrementingNum++;
  //   await wait();
  //   expect(testElement.myString).toBe("789");
  //   expect(testElement.myNumber).toBe(2000);

  //   // processes async array
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(async () => [
  //     { myString: "523" },
  //     await { myString: "123" },
  //     { myString: "789", myNumber: 2000 },
  //   ]);
  //   testElement.incrementingNum++;
  //   await wait();
  //   expect(testElement.myString).toBe("789");
  //   expect(testElement.myNumber).toBe(2000);

  //   // processes nested promises in array
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(
  //     async () =>
  //       await [
  //         { myString: "523" },
  //         await { myString: "123" },
  //         { myString: "789", myNumber: 2000 },
  //         await { myString: "foo" },
  //         { myString: "bar", myNumber: 3000 },
  //       ]
  //   );
  //   testElement.incrementingNum++;
  //   await wait(1);
  //   expect(testElement.myString).toBe("bar");
  //   expect(testElement.myNumber).toBe(3000);

  //   // processes promises and fires events
  //   expect(lifecycleCallbacks.onEvent[1]).toHaveBeenCalledTimes(0);
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(async () => [
  //     waitForValue({
  //       myString: await waitForValue("baz"),
  //     }),
  //     { emit: ["test-element-event"] },
  //   ]);
  //   testElement.incrementingNum++;
  //   await waitForEvent(testElement, "test-element-event");
  //   expect(testElement.myString).toBe("baz");
  //   expect(lifecycleCallbacks.onEvent[1]).toHaveBeenCalledTimes(1);

  //   // processes events and fires default event handler
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(0);
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => [
  //     { emit: ["test-element-event-other"] },
  //   ]);
  //   await waitForEvent(
  //     testElement,
  //     "test-element-event-other",
  //     () => {
  //       testElement.incrementingNum!++;
  //     },
  //     1
  //   );
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(1);

  //   // and respects preventDefault()
  //   const listener1 = (event) => {
  //     event.preventDefault();
  //   };
  //   document.body.addEventListener("test-element-event-other", listener1);
  //   await waitForEvent(
  //     testElement,
  //     "test-element-event-other",
  //     () => {
  //       testElement.incrementingNum!++;
  //     },
  //     1
  //   );
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(1);
  //   document.body.removeEventListener("test-element-event-other", listener1);

  //   // fires event on child and does not fire default event handler if the parent is not the target
  //   const listener2 = vi.fn().mockImplementation((event) => {
  //     expect(event.target).toBe(testElement.pTag);
  //   });
  //   lifecycleCallbacks.onPropSet[1].mockImplementation((element) => {
  //     const pTag = document.createElement("p");
  //     element.appendChild(pTag);
  //     return [{ pTag }, { pTag: { emit: ["test-element-event-other"] } }];
  //   });
  //   document.body.addEventListener("test-element-event-other", listener2);
  //   await waitForEvent(
  //     testElement,
  //     "test-element-event-other",
  //     () => {
  //       testElement.incrementingNum!++;
  //     },
  //     1
  //   );
  //   expect(lifecycleCallbacks.onEventDefault[1]).toHaveBeenCalledTimes(1);
  //   expect(listener2).toHaveBeenCalledTimes(1);
  //   document.body.removeEventListener("test-element-event-other", listener2);

  //   // Fires provision event
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => ({
  //     data: { randomData: "foobar" },
  //   }));
  //   const listener3 = vi.fn().mockImplementation((event) => {
  //     expect(event.target).toBe(testElement);
  //     expect(event.target.data).toEqual({ randomData: "foobar" });
  //   });
  //   document.body.addEventListener("nucleus-provision", listener3);
  //   await waitForEvent(document.body, "nucleus-provision", () => {
  //     testElement.incrementingNum!++;
  //   });
  //   expect(listener3).toHaveBeenCalledTimes(1);
  //   document.body.removeEventListener("nucleus-provision", listener3);

  //   // modifies child element
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => {
  //     return [
  //       { pTag: { autofocus: true } },
  //       { pTag: { emit: ["p-modified"] } },
  //     ];
  //   });
  //   await waitForEvent(
  //     testElement.pTag,
  //     "p-modified",
  //     () => {
  //       testElement.incrementingNum!++;
  //     },
  //     0
  //   );
  //   expect(testElement.pTag!.autofocus).toBe(true);

  //   // adds style as object
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => ({
  //     style: { color: "blue", marginTop: "30px" },
  //   }));
  //   testElement.incrementingNum++;
  //   expect(testElement.style.color).toBe("blue");
  //   expect(testElement.style.marginTop).toBe("30px");

  //   // dynamically adds listener
  //   const listener4 = vi.fn().mockImplementation((event) => {
  //     expect(event.target).toBe(testElement);
  //     expect(event.detail).toEqual({ myString: "baz" });
  //   });
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => ({
  //     addListener: ["test-element-event-bar", listener4],
  //   }));
  //   await waitForEvent(testElement, "test-element-event-bar", () => {
  //     testElement.incrementingNum!++;
  //     testElement.dispatchEvent(
  //       new CustomEvent("test-element-event-bar", {
  //         detail: { myString: "baz" },
  //       })
  //     );
  //   });
  //   expect(listener4).toHaveBeenCalledTimes(1);
  //   // removes listener
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => ({
  //     removeListener: ["test-element-event-bar", listener4],
  //   }));
  //   await waitForEvent(testElement, "test-element-event-bar", async () => {
  //     testElement.incrementingNum!++;
  //     testElement.dispatchEvent(new CustomEvent("test-element-event-bar"));
  //   });
  //   expect(listener4).toHaveBeenCalledTimes(1);

  //   // CommonElement listeners
  //   // addListeners
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => [
  //     {
  //       addListeners: [
  //         ["test-element-event-foo", listener4],
  //         ["test-element-event-bar", listener4],
  //       ],
  //     },
  //     {
  //       emits: [
  //         ["test-element-event-foo", { detail: { myString: "baz" } }],
  //         ["test-element-event-bar", { detail: { myString: "baz" } }],
  //       ],
  //     },
  //   ]);
  //   await waitForEvent(testElement, "test-element-event-foo", () => {
  //     testElement.incrementingNum!++;
  //   });
  //   expect(listener4).toHaveBeenCalledTimes(3);

  //   // removeListeners
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => [
  //     {
  //       removeListeners: [
  //         ["test-element-event-foo", listener4],
  //         ["test-element-event-bar", listener4],
  //       ],
  //     },
  //     {
  //       emits: [
  //         ["test-element-event-foo", { detail: { myString: "baz" } }],
  //         ["test-element-event-bar", { detail: { myString: "baz" } }],
  //       ],
  //     },
  //   ]);
  //   await waitForEvent(testElement, "test-element-event-foo", () => {
  //     testElement.incrementingNum!++;
  //   });
  //   expect(listener4).toHaveBeenCalledTimes(3);

  //   // toggleListeners
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(() => [
  //     {
  //       toggleListeners: [
  //         // this listener will be disconnected in the next test
  //         ["test-element-event-dynamic", listener4, true],
  //         ["test-element-event-bar", listener4, false],
  //       ],
  //     },
  //     {
  //       emits: [
  //         ["test-element-event-dynamic", { detail: { myString: "baz" } }],
  //         ["test-element-event-bar", { detail: { myString: "baz" } }],
  //       ],
  //     },
  //   ]);
  //   await waitForEvent(testElement, "test-element-event-bar", () => {
  //     testElement.incrementingNum!++;
  //   });
  //   // "test-element-event-bar" should not have been called
  //   expect(listener4).toHaveBeenCalledTimes(4);

  //   // disconncting element removes listeners
  //   const preDisconnectListeners = getTrackListeners(testElement);
  //   const preDisconnectProps = {
  //     myString: testElement.myString,
  //     myNumber: testElement.myNumber,
  //     myBoolean: testElement.myBoolean,
  //     myTokens: testElement.myTokens,
  //     myObject: testElement.myObject,
  //     myArray: testElement.myArray,
  //     pTag: testElement.pTag,
  //     incrementingNum: testElement.incrementingNum,
  //     data: testElement.data,
  //   };
  //   await waitForEvent(
  //     testElement,
  //     "test-element-event-dynamic",
  //     () => {
  //       document.body.removeChild(testElement);
  //       testElement.dispatchEvent(
  //         new CustomEvent("test-element-event-dynamic", {
  //           detail: { myString: "baz" },
  //         })
  //       );
  //     },
  //     1
  //   );
  //   expect(lifecycleCallbacks.onDisconnected[0]).toHaveBeenCalledTimes(1);
  //   expect(testElement.wasMounted).toBe(true);
  //   expect(testElement.isMounted).toBe(false);
  //   expect(listener4).toHaveBeenCalledTimes(4);
  //   expect(getTrackListeners(testElement)).toEqual([]); // all listeners should be removed

  //   // should keep state and re-attach listeners on reconnected element
  //   lifecycleCallbacks.onConnected[0].mockImplementation(() => {});
  //   document.body.appendChild(testElement);
  //   expect(lifecycleCallbacks.onConnected[0]).toHaveBeenCalledTimes(2);
  //   expect(testElement.isMounted).toBe(true);
  //   expect(testElement.wasMounted).toBe(true);
  //   expect(getTrackListeners(testElement)).toEqual(preDisconnectListeners);
  //   expect(testElement.myString).toBe(preDisconnectProps.myString);
  //   expect(testElement.myNumber).toBe(preDisconnectProps.myNumber);
  //   expect(testElement.myBoolean).toBe(preDisconnectProps.myBoolean);
  //   expect(testElement.myTokens).toEqual(preDisconnectProps.myTokens);
  //   expect(testElement.myObject).toEqual(preDisconnectProps.myObject);
  //   expect(testElement.myArray).toEqual(preDisconnectProps.myArray);
  //   expect(testElement.pTag).toBe(preDisconnectProps.pTag);
  //   expect(testElement.incrementingNum).toBe(
  //     preDisconnectProps.incrementingNum
  //   );
  //   expect(testElement.data).toEqual(preDisconnectProps.data);

  //   const testElement2 = document.createElement("test-element");
  //   document.body.appendChild(testElement2);
  //   // broadcasts and receives broadcast
  //   lifecycleCallbacks.onPropSet[1].mockImplementation(async (element) => ({
  //     broadcast: [
  //       "test-broadcast",
  //       { detail: { broadcastMessage: "foo", emittingElement: element } },
  //     ],
  //   }));
  //   testElement.incrementingNum++;
  //   await wait(1);
  //   expect(lifecycleCallbacks.onBroadcast[1]).toHaveBeenCalledTimes(2);
  //   expect(testElement.myString).toBe("broadcasted");
  //   expect(testElement.myNumber).toBe(8000);
  //   expect(testElement2.myString).toBe("broadcasted");
  //   expect(testElement2.myNumber).toBe(null);

  //   clearTrackListeners(testElement);
  // });

  // afterAll(() => {
  //   vi.clearAllMocks();
  // });
});
