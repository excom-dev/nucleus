// @vitest-environment happy-dom

import { describe, it, expect } from "@excom-dev/heft-rig/node_modules/vitest";
import * as utils from "./index";

describe("nucleus-utils", () => {
  it("tc", () => {
    expect(utils.tc(() => 1)).to.equal(1);
    expect(
      utils.tc(() => {
        throw new Error();
      })
    ).to.be.undefined;
  });
  it("isPojo", () => {
    expect(utils.isPojo({})).to.be.true;
    expect(utils.isPojo([])).to.be.false;
    expect(utils.isPojo(null)).to.be.false;
    expect(utils.isPojo(undefined)).to.be.false;
    expect(utils.isPojo(1)).to.be.false;
    expect(utils.isPojo("")).to.be.false;
    expect(utils.isPojo(true)).to.be.false;
    expect(utils.isPojo(() => {})).to.be.false;
  });
  it("objToAttrs", () => {
    let result;
    result = utils.objToAttrs({ autoPlay: true });
    expect(result).to.deep.equal({ autoplay: "" });
    result = utils.objToAttrs({ autoPlay: false });
    expect(result).to.deep.equal({ autoplay: null });
    result = utils.objToAttrs({ autoPlay: 1 });
    expect(result).to.deep.equal({ autoplay: "1" });
    result = utils.objToAttrs({ autoPlay: 1.1 });
    expect(result).to.deep.equal({ autoplay: "1.1" });
    result = utils.objToAttrs({ autoPlay: "hello" });
    expect(result).to.deep.equal({ autoplay: "hello" });
    result = utils.objToAttrs({ autoPlay: ["hello", "world"] });
    expect(result).to.deep.equal({ autoplay: "2" });
  });
});

describe("bindParamsToString", () => {
  it("works without namespace", () => {
    const el = utils.createElement("div", {
      attributes: {
        foo: "bar",
        baz: "qux",
      },
    });
    const result = utils.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "",
      el.attributes
    );
    expect(result).to.equal("/test/bar/qux?x=123");
  });

  it("works with missing attr", () => {
    const el = utils.createElement("div", {
      attributes: {
        baz: "qux",
      },
    });
    const result = utils.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "",
      el.attributes
    );
    expect(result).to.equal("/test//qux?x=123");
  });

  it("works with namespace", () => {
    const el = utils.createElement("div", {
      attributes: {
        "data-foo": "bar",
        "data-baz": "qux",
      },
    });
    const result = utils.bindParamsToString(
      "/test/:foo/:baz?x=123",
      "data",
      el.attributes
    );
    expect(result).to.equal("/test/bar/qux?x=123");
  });

  it("works with custom attributes & camelCasing", () => {
    const el = utils.createElement("an-element", {
      attributes: {
        "my-attr": "123",
        "my-other-attr": "456",
      },
    });
    const result = utils.bindParamsToString(
      "/test/:attr/:otherAttr?x=123",
      "my",
      el.attributes
    );
    expect(result).to.equal("/test/123/456?x=123");
  });

  it("replaces multiple params matching the same attr", () => {
    const el = utils.createElement("div", {
      attributes: {
        "x-foo-bar": "bar",
        "x-baz": "qux",
      },
    });
    const result = utils.bindParamsToString(
      "/test/:fooBar/:fooBar/:baz?x=123",
      "x",
      el.attributes
    );
    expect(result).to.equal("/test/bar/bar/qux?x=123");
  });

  it("should avoid numbers as params", () => {
    const el = utils.createElement("div", {
      attributes: {
        "param-:3000": "bar",
        "param-xyz": "qux",
      },
    });
    const result = utils.bindParamsToString(
      "localhost:3000/test:xyz",
      "param",
      el.attributes
    );
    expect(result).to.equal("localhost:3000/testqux");
  });
});

describe("mergeSearchParamsIntoUrl", () => {
  it("merges search params into URL", () => {
    const url = "http://example.com/api";
    const params = new URLSearchParams({ foo: "bar", baz: "qux" });
    const result = utils.mergeSearchParamsIntoUrl(url, params);
    expect(result).to.equal("http://example.com/api?foo=bar&baz=qux");
  });

  it("handles existing search params in URL", () => {
    const url = "http://example.com/api?existing=param";
    const params = new URLSearchParams({ foo: "bar", baz: "qux" });
    const result = utils.mergeSearchParamsIntoUrl(url, params);
    expect(result).to.equal(
      "http://example.com/api?existing=param&foo=bar&baz=qux"
    );
  });

  it("returns the same URL if no params are provided", () => {
    const url = "http://example.com/api";
    const result = utils.mergeSearchParamsIntoUrl(url, new URLSearchParams());
    expect(result).to.equal(url);
  });
});

describe("jsonToSearchParams", () => {
  it("converts JSON to URLSearchParams", () => {
    const json = { foo: "bar", baz: "qux" };
    const result = utils.jsonToSearchParams(json);
    expect(result instanceof URLSearchParams).toBe(true);
    expect(result.get("foo")).toBe("bar");
    expect(result.get("baz")).toBe("qux");
  });

  it("returns empty URLSearchParams for empty object", () => {
    const json = {};
    const result = utils.jsonToSearchParams(json);
    expect(result instanceof URLSearchParams).toBe(true);
    expect(result.toString()).toBe("");
  });

  it("returns empty param for empty value", () => {
    const json = { foo: "", baz: "qux" };
    const result = utils.jsonToSearchParams(json).toString();
    expect(result).toBe("foo=&baz=qux");
  });

  it("stringifies and encodes nested objects", () => {
    const json = { foo: { bar: "baz" }, qux: "quux", arrayKey: [1, 2, 3] };
    const result = utils.jsonToSearchParams(json).toString();
    expect(result).toBe(
      "foo=%7B%22bar%22%3A%22baz%22%7D&qux=quux&arrayKey=%5B1%2C2%2C3%5D"
    );
  });

  it("stringifies and encodes in a way that can be parsed back", () => {
    const json = {
      foo: "bar",
      baz: "qux",
      nested: { a: 1, b: 2 },
      arrayKey: [1, 2, 3],
    };
    const params = utils.jsonToSearchParams(json);
    const result = new URLSearchParams(params.toString());
    expect(result.get("foo")).toBe("bar");
    expect(result.get("baz")).toBe("qux");
    expect(result.get("nested")).toBe('{"a":1,"b":2}');

    const url = "http://example.com/api?" + params.toString();
    const parsedUrl = new URL(url);
    expect(parsedUrl.searchParams.get("foo")).toBe("bar");
    expect(parsedUrl.searchParams.get("baz")).toBe("qux");
    expect(parsedUrl.searchParams.get("nested")).toBe('{"a":1,"b":2}');
    expect(parsedUrl.searchParams.get("arrayKey")).toBe("[1,2,3]");
  });
});
