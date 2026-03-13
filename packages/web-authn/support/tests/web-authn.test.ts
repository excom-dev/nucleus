import "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  waitForEvent,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";

const vi = (globalThis as any).vi;

vi.mock("@simplewebauthn/browser", () => ({
  startRegistration: vi.fn(),
  startAuthentication: vi.fn(),
}));

const mockStartRegistration = vi.mocked(startRegistration);
const mockStartAuthentication = vi.mocked(startAuthentication);

function mockOptionsEndpoint(options = { challenge: "abc123" }) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(options), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ),
  );
}

describe("web-authn", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    mockStartRegistration.mockReset();
    mockStartAuthentication.mockReset();
  });

  it("defines the web-authn custom element", () => {
    expect(customElements.get("web-authn")).toBeTruthy();
  });

  it("finds form element on connect", () => {
    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn><form><input name="username" value="alice"></form></web-authn>`,
    );

    expect(el.getFormElement()).toBeInstanceOf(HTMLFormElement);
  });

  it("emits error when required attributes are missing", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn><form></form></web-authn>`,
    );

    const spy = vi.fn();
    el.addEventListener("web-authn-error", spy);

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    expect(spy).toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalled();
  });

  it("prevents default on form submit", () => {
    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/options" verify-url="/verify" start-method="register">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    mockOptionsEndpoint();
    mockStartRegistration.mockResolvedValue({ id: "cred-1" });

    const event = new Event("submit", { cancelable: true, bubbles: true });
    const preventSpy = vi.spyOn(event, "preventDefault");

    el.querySelector("form")!.dispatchEvent(event);

    expect(preventSpy).toHaveBeenCalled();
  });

  it("calls startRegistration during register flow", async () => {
    const fetchSpy = mockOptionsEndpoint({ challenge: "reg-challenge" });
    mockStartRegistration.mockResolvedValue({ id: "cred-1", type: "public-key" });

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/register/options" verify-url="/api/register/verify" start-method="register">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    const triggerPromise = waitForEvent(el, "web-authn-submit");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await triggerPromise;

    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:3000/api/register/options",
      expect.objectContaining({ method: "POST" }),
    );
    expect(mockStartRegistration).toHaveBeenCalledWith({
      optionsJSON: { challenge: "reg-challenge" },
    });
  });

  it("calls startAuthentication during authenticate flow", async () => {
    mockOptionsEndpoint({ challenge: "auth-challenge" });
    mockStartAuthentication.mockResolvedValue({ id: "cred-2", response: {} });

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/auth/options" verify-url="/api/auth/verify" start-method="authenticate">
        <form><input name="username" value="bob"></form>
      </web-authn>`,
    );

    const triggerPromise = waitForEvent(el, "web-authn-submit");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await triggerPromise;

    expect(mockStartAuthentication).toHaveBeenCalledWith({
      optionsJSON: { challenge: "auth-challenge" },
    });
  });

  it("emits error when options fetch fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(null, { status: 500, statusText: "Internal Server Error" }),
      ),
    );

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/options" verify-url="/api/verify" start-method="register">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    const errorPromise = waitForEvent(el, "web-authn-error");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await errorPromise;
  });

  it("emits error when startMethod is invalid", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockOptionsEndpoint();

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/options" verify-url="/api/verify" start-method="invalid">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    const errorPromise = waitForEvent(el, "web-authn-error");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await errorPromise;
  });

  it("emits error when startRegistration rejects", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockOptionsEndpoint();
    mockStartRegistration.mockRejectedValue(new Error("User cancelled"));

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/options" verify-url="/api/verify" start-method="register">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    const errorPromise = waitForEvent(el, "web-authn-error");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await errorPromise;
  });

  it("sends form data as JSON in the options fetch body", async () => {
    const fetchSpy = mockOptionsEndpoint();
    mockStartRegistration.mockResolvedValue({ id: "cred-1" });

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/options" verify-url="/api/verify" start-method="register">
        <form>
          <input name="username" value="alice">
          <input name="displayName" value="Alice">
        </form>
      </web-authn>`,
    );

    const triggerPromise = waitForEvent(el, "web-authn-submit");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await triggerPromise;

    const [, init] = fetchSpy.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.username).toBe("alice");
    expect(body.displayName).toBe("Alice");
  });

  it("interpolates params in verifyUrl via trigger → load event", async () => {
    mockOptionsEndpoint();
    mockStartRegistration.mockResolvedValue({ id: "cred-1" });

    const el = fixture<HTMLWebAuthnElement>(
      `<web-authn options-url="/api/options" verify-url="/api/:userId/verify" start-method="register" param-user-id="42">
        <form><input name="username" value="alice"></form>
      </web-authn>`,
    );

    let loadDetail: any;
    el.addEventListener("web-authn-submit", (e: any) => {
      loadDetail = e.detail;
    });

    const triggerPromise = waitForEvent(el, "web-authn-submit");

    el.querySelector("form")!.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true }),
    );

    await triggerPromise;

    expect(loadDetail[0]).toBe("http://localhost:3000/api/42/verify");
    expect(loadDetail[1].method).toBe("POST");
    expect(loadDetail[1].credentials).toBe("include");
  });
});
