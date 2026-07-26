import { MESSAGE_SOURCE, type BridgeMessage } from "../lib/protocol";

type WireMessage =
  | BridgeMessage
  | {
      source: typeof MESSAGE_SOURCE;
      type: "publicize";
      recordJson: string;
    };

/**
 * Isolated-world bridge: page postMessage → extension runtime.
 * Accepts JSON-stringified records from the MAIN-world hook.
 */
export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_start",
  world: "ISOLATED",
  main() {
    window.addEventListener("message", (event) => {
      if (event.source !== window) return;
      const data = event.data as WireMessage | null;
      if (!data || data.source !== MESSAGE_SOURCE) return;

      let message: BridgeMessage;
      if (data.type === "publicize" && "recordJson" in data) {
        try {
          message = {
            source: MESSAGE_SOURCE,
            type: "publicize",
            record: JSON.parse(data.recordJson),
          };
        } catch {
          return;
        }
      } else if (data.type === "publicize" || data.type === "ready") {
        message = data;
      } else {
        return;
      }

      browser.runtime.sendMessage(message).catch(() => {
        // DevTools / background may not be listening yet.
      });
    });
  },
});
