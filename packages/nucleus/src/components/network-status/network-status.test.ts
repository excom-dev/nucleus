// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeAll } from "vitest";
import "./define";
import { wait } from "../../common/utils";

describe("network-status", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  beforeAll(() => {
    // Mock navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true
    });
  });

  it("creates element without errors", async () => {
    const networkStatus = document.createElement("network-status");
    document.body.appendChild(networkStatus);
    await wait();

    expect(networkStatus).toBeDefined();
    expect(networkStatus.tagName.toLowerCase()).toBe('network-status');
  });

  it("responds to online/offline events", async () => {
    const networkStatus = document.createElement("network-status");
    document.body.appendChild(networkStatus);

    let eventFired = false;
    networkStatus.addEventListener('network-offline', () => {
      eventFired = true;
    });

    await wait();

    // Simulate going offline
    Object.defineProperty(navigator, 'onLine', { value: false });
    window.dispatchEvent(new Event('offline'));
    await wait();

    expect(eventFired).toBe(true);
  });

  it("has correct attributes when configured", async () => {
    const networkStatus = document.createElement("network-status");
    networkStatus.setAttribute('show-indicator', '');
    networkStatus.setAttribute('show-text', '');
    document.body.appendChild(networkStatus);
    await wait();

    expect(networkStatus.hasAttribute('show-indicator')).toBe(true);
    expect(networkStatus.hasAttribute('show-text')).toBe(true);
  });
});