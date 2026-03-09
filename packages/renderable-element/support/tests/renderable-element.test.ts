import { RenderableElement } from "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";

const TAG = "renderable-element-test";
if (!customElements.get(TAG)) {
  RenderableElement.define(TAG);
}

describe("RenderableElement", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    UIKitLogger.unsuppress();
  });

  it("defines a custom element tag", () => {
    expect(customElements.get(TAG)).toBeTruthy();
  });

  it("starts with default state", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    expect(el).dom.to.equalTag(`<${TAG}></${TAG}>`);
    expect(el.isActive).toBeFalsy();
    expect(el.isLoading).toBeFalsy();
    expect(el.isError).toBeFalsy();
    expect(el.didLoad).toBeFalsy();
    expect(el.templateContent).toBeFalsy();
  });

  it("resolves render promise handlers", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const resolve = vi.fn();
    const reject = vi.fn();
    el.renderPromiseObject = { resolve, reject };
    el.resolveRenderPromise();
    expect(resolve).toHaveBeenCalled();
    expect(reject).not.toHaveBeenCalled();
    expect(el.renderPromiseObject).toBeNull();
  });

  it("resolveRenderPromise is a no-op when no promise object", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    el.renderPromiseObject = null;
    el.resolveRenderPromise();
    expect(el.renderPromiseObject).toBeNull();
  });

  it("has default preFetch of lazy", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    expect(el.preFetch).toBe("lazy");
  });

  it("accepts eager preFetch", () => {
    UIKitLogger.suppress();
    const el = fixture<any>(`<${TAG} pre-fetch="eager"></${TAG}>`);
    expect(el.preFetch).toBe("eager");
  });

  it("renderChildren does nothing when no template content", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    const result = el.renderChildren();
    expect(result).toBeFalsy();
  });

  it("renders inline template content when isActive is set", async () => {
    UIKitLogger.suppress();
    const el = fixture<any>(
      `<${TAG}><template><p>Hello</p></template></${TAG}>`,
    );
    el.isActive = true;
    await wait(50);
    expect(el.querySelector("p")?.textContent).toBe("Hello");
    expect(el).dom.to.equalTag(
      `<${TAG} is-active did-load></${TAG}>`,
    );
  });

  it("removes rendered content when isActive is unset", async () => {
    UIKitLogger.suppress();
    const el = fixture<any>(
      `<${TAG}><template><p>Temp</p></template></${TAG}>`,
    );
    el.isActive = true;
    await wait(50);
    expect(el.querySelector("p")).not.toBeNull();

    el.isActive = false;
    await wait(50);
    expect(el.querySelector("p")).toBeNull();
    expect(el).dom.to.equalTag(`<${TAG}></${TAG}>`);
  });

  it("resets didLoad when template is unrendered without persistContent", async () => {
    UIKitLogger.suppress();
    const el = fixture<any>(
      `<${TAG}><template><span>X</span></template></${TAG}>`,
    );
    el.isActive = true;
    await wait(50);
    expect(el.didLoad).toBe(true);

    el.isActive = false;
    await wait(50);
    expect(el.didLoad).toBe(false);
    expect(el.templateContent).toBeNull();
  });

  it("preserves template content when persistContent is true", async () => {
    UIKitLogger.suppress();
    const el = fixture<any>(
      `<${TAG} persist-content><template><span>Keep</span></template></${TAG}>`,
    );
    el.isActive = true;
    await wait(50);
    expect(el.querySelector("span")).not.toBeNull();

    el.isActive = false;
    await wait(50);
    expect(el.didLoad).toBe(true);
    expect(el.templateContent).not.toBeNull();
  });

  it("bypassCache defaults to false", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    expect(el.bypassCache).toBeFalsy();
  });

  it("has isActive, isLoading, isError, didLoad properties", () => {
    const el = fixture<any>(`<${TAG}></${TAG}>`);
    expect(el.isActive).toBeFalsy();
    expect(el.isLoading).toBeFalsy();
    expect(el.isError).toBeFalsy();
    expect(el.didLoad).toBeFalsy();
  });
});
