import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
import "../../index";
import {
  lastStatus,
  removePermissions,
  resetPermissions,
  statuses,
  stubPermissions,
} from "./fake-permissions";

const mount = (name?: string) =>
  fixture<HTMLDetectPermissionElement>(
    name === undefined
      ? `<detect-permission></detect-permission>`
      : `<detect-permission permission-name="${name}"></detect-permission>`
  );

// the query promise settles on a microtask
const settle = () => wait(0);

describe("detect-permission", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    resetPermissions();
  });

  it("reads the initial state without firing change", async () => {
    const query = stubPermissions({ notifications: "granted" });
    const change = vi.fn();
    document.body.addEventListener("detect-permission-changed", change);

    const el = mount("notifications");
    await settle();

    expect(query).toHaveBeenCalledWith({ name: "notifications" });
    expect(el).dom.to.equalTag(
      `<detect-permission is-granted permission-name="notifications" permission-state="granted"></detect-permission>`
    );
    expect(el.provision).toEqual({ name: "notifications", state: "granted" });
    expect(lastStatus().listeners.size).toBe(1);
    expect(change).not.toHaveBeenCalled();
  });

  it("reports denied and prompt without is-granted", async () => {
    stubPermissions({ camera: "denied", microphone: "prompt" });

    const camera = mount("camera");
    await settle();
    expect(camera.getAttribute("permission-state")).toBe("denied");
    expect(camera.hasAttribute("is-granted")).toBe(false);

    const mic = mount("microphone");
    await settle();
    expect(mic.getAttribute("permission-state")).toBe("prompt");
    expect(mic.hasAttribute("is-granted")).toBe(false);
  });

  it("follows the status change: attributes, a new provision and the event", async () => {
    stubPermissions({ geolocation: "prompt" });
    const el = mount("geolocation");
    await settle();
    const status = lastStatus();
    const change = vi.fn();
    el.parentElement!.addEventListener("detect-permission-changed", change);
    const before = el.provision;

    status.flip("granted");

    expect(el.getAttribute("permission-state")).toBe("granted");
    expect(el.hasAttribute("is-granted")).toBe(true);
    expect(el.provision).not.toBe(before);
    expect(el.provision).toEqual({ name: "geolocation", state: "granted" });
    expect(change).toHaveBeenCalledTimes(1);
    expect(change.mock.calls[0][0].detail).toBe(el.provision);

    status.flip("denied");

    expect(el.hasAttribute("is-granted")).toBe(false);
    expect(el.getAttribute("permission-state")).toBe("denied");
    expect(change).toHaveBeenCalledTimes(2);
  });

  it("re-queries when permission-name changes and drops the old status", async () => {
    const query = stubPermissions({ camera: "granted", microphone: "denied" });
    const el = mount("camera");
    await settle();
    const old = lastStatus();
    const handler = old.addEventListener.mock.calls[0][1];

    el.setAttribute("permission-name", "microphone");
    // stale facts are gone while the new query is pending
    expect(el.hasAttribute("permission-state")).toBe(false);
    expect(el.provision).toBe(null);
    await settle();

    expect(query).toHaveBeenCalledTimes(2);
    expect(old.removeEventListener.mock.calls[0].slice(0, 2)).toEqual([
      "change",
      handler,
    ]);
    expect(old.listeners.size).toBe(0);
    expect(el.provision).toEqual({ name: "microphone", state: "denied" });

    // the old status is inert now
    old.flip("granted");
    expect(el.getAttribute("permission-state")).toBe("denied");
  });

  it("ignores a query that settles after the name changed", async () => {
    stubPermissions({ camera: "granted", microphone: "denied" });
    const el = mount("camera");
    el.setAttribute("permission-name", "microphone");
    await settle();

    expect(el.provision).toEqual({ name: "microphone", state: "denied" });
    expect(statuses.filter((s) => s.listeners.size > 0)).toHaveLength(1);
  });

  it("clears everything when permission-name is removed", async () => {
    stubPermissions({ camera: "granted" });
    const el = mount("camera");
    await settle();
    const status = lastStatus();

    el.removeAttribute("permission-name");

    expect(el).dom.to.equalTag(`<detect-permission></detect-permission>`);
    expect(el.provision).toBe(null);
    expect(status.listeners.size).toBe(0);
  });

  it("does nothing without a permission-name", () => {
    const query = stubPermissions();
    const el = mount();
    expect(query).not.toHaveBeenCalled();
    expect(el.provision).toBe(null);
    expect(el.hasAttribute("is-error")).toBe(false);
  });

  it("sets is-error and logs once when the Permissions API is missing", () => {
    removePermissions();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const el = mount("camera");

    expect(el.hasAttribute("is-error")).toBe(true);
    expect(el.provision).toBe(null);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0].join(" ")).toContain("detect-permission");
  });

  it("sets is-error when the query rejects, and clears it on a good name", async () => {
    stubPermissions({ camera: "granted" }, ["bogus"]);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const el = mount("bogus");
    await settle();

    expect(el.hasAttribute("is-error")).toBe(true);
    expect(el.hasAttribute("permission-state")).toBe(false);
    expect(el.provision).toBe(null);
    expect(error).toHaveBeenCalledTimes(1);

    el.setAttribute("permission-name", "camera");
    await settle();

    expect(el.hasAttribute("is-error")).toBe(false);
    expect(el.provision).toEqual({ name: "camera", state: "granted" });
  });

  it("sets is-error and logs when the query throws synchronously", () => {
    stubPermissions({ camera: "granted" });
    vi.spyOn(navigator.permissions, "query").mockImplementation(() => {
      throw new TypeError("not a valid PermissionName");
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const el = mount("bogus");

    expect(el.hasAttribute("is-error")).toBe(true);
    expect(el.provision).toBe(null);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0].join(" ")).toContain("detect-permission");
  });

  it("removes its listener on disconnect", async () => {
    stubPermissions({ camera: "prompt" });
    const el = mount("camera");
    await settle();
    const status = lastStatus();
    const handler = status.addEventListener.mock.calls[0][1];

    el.remove();
    await wait(0);

    expect(status.removeEventListener.mock.calls[0].slice(0, 2)).toEqual([
      "change",
      handler,
    ]);
    expect(status.listeners.size).toBe(0);

    status.flip("granted");
    expect(el.hasAttribute("is-granted")).toBe(false);
  });

  it("keeps listening across a synchronous move", async () => {
    const query = stubPermissions({ camera: "prompt" });
    const el = mount("camera");
    await settle();
    const parent = el.parentElement!;
    const status = lastStatus();

    el.remove();
    parent.append(el);
    await settle();

    expect(query).toHaveBeenCalledTimes(1);
    expect(status.listeners.size).toBe(1);
    status.flip("granted");
    expect(el.hasAttribute("is-granted")).toBe(true);
  });

  it("re-queries on a genuine reconnect", async () => {
    const query = stubPermissions({ camera: "prompt" });
    const el = mount("camera");
    await settle();
    const first = lastStatus();

    el.remove();
    await settle();
    document.body.append(el);
    await settle();

    expect(query).toHaveBeenCalledTimes(2);
    expect(first.listeners.size).toBe(0);
    expect(lastStatus().listeners.size).toBe(1);
    expect(el.provision).toEqual({ name: "camera", state: "prompt" });
  });
});
