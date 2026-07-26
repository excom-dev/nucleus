import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  spyFetch,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import "../../index";

const fetchStubs = {
  success: () => ({
    status: 200,
    body: JSON.stringify({ foo: "bar" }),
  }),
  error: () => ({
    status: 500,
    body: JSON.stringify({ error: "bar" }),
  }),
};

describe("provider-fetch", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("sets state attributes and fetches data", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success() as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
      expect(providerFetch.data).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-success></provider-fetch>`,
      );
      expect(providerFetch.data?.body).toEqual({ foo: "bar" });
    });

    providerFetch.setAttribute("api-url", "/api/test");
    await wait(10);
    expect.assertions(5);
  });

  it("sets state attributes and fetches data with formRef", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch form-ref="form" api-method="post">
        <form>
          <input type="text" name="name" value="John Doe">
          <input type="email" name="email" value="j@doe.com">
          <input type="number" name="age" value="50">
          <input type="range" name="volume" min="0" max="100" value="20">
          <input type="tel" name="phone" value="123-456-7890">
          <input type="url" name="website" value="https://example.com">
        </form>
      </provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success() as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch is-loading form-ref="form" api-method="post" api-url="/api/test"></provider-fetch>`,
      );
      expect(providerFetch.data).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: expect.toSatisfy((body: string) => {
            expect(JSON.parse(body)).toEqual(
              expect.objectContaining({
                name: "John Doe",
                email: "j@doe.com",
                age: 50,
                volume: 20,
                phone: "123-456-7890",
                website: "https://example.com",
              }),
            );
            return true;
          }),
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch is-success form-ref="form" api-method="post" api-url="/api/test"></provider-fetch>`,
      );
      expect(providerFetch.data?.body).toEqual({ foo: "bar" });
    });

    providerFetch.setAttribute("api-url", "/api/test");
    await wait(10);
    expect.assertions(6);
  });

  it("handles fetch error", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.error as any);

    UIKitLogger.suppress();
    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
      expect(providerFetch.data).toEqual(null);
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/test",
        expect.objectContaining({
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        }),
      );
    });

    providerFetch.addEventListener("provider-fetch-error", () => {
      UIKitLogger.unsuppress();
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-error></provider-fetch>`,
      );
      expect(providerFetch.data?.body).toEqual({ error: "bar" });
    });

    providerFetch.setAttribute("api-url", "/api/test");
    await wait(10);
    expect.assertions(5);
  });

  it("interpolates params from its own attributes", async () => {
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const fetchSpy = spyFetch(fetchStubs.success as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/users/123" is-loading></provider-fetch>`,
      );
      expect(providerFetch.data).toEqual(null);
    });

    providerFetch.addEventListener("provider-fetch-success", () => {
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/users/123" is-success></provider-fetch>`,
      );
      expect(providerFetch.data?.body).toEqual({ foo: "bar" });
      const calledUrl = fetchSpy.mock.calls[0][0] as string;
      expect(calledUrl).toBe("http://localhost:3000/api/users/123");
    });

    providerFetch.setAttribute("api-url", "/api/users/123");
    await wait(10);
    expect.assertions(5);
  });

  it("aborts existing fetch when new one is triggered", async () => {
    // TODO there may be an intermittent failure here, need to investigate.
    const providerFetch = fixture<HTMLProviderFetchElement>(
      `<provider-fetch></provider-fetch>`,
    );
    const _ = spyFetch(fetchStubs.success as any);

    providerFetch.addEventListener("provider-fetch-loading", () => {
      // fires twice
      expect(providerFetch).dom.to.equalTag(
        `<provider-fetch api-url="/api/test" is-loading></provider-fetch>`,
      );
    });
    let secondFetch = false;
    providerFetch.addEventListener("provider-fetch-success", () => {
      // fires once
      expect(secondFetch).toBe(true);
    });
    providerFetch.setAttribute("api-url", "/api/test");
    secondFetch = true;
    providerFetch.dispatchEvent(new CustomEvent("provider-fetch-trigger"));
    await wait(10);
    expect.assertions(3);
  });
});
