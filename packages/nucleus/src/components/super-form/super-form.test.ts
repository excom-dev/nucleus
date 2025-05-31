// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from "vitest";
import { waitForEvent } from "../../common/test-utils";
import "./define";
import { formToJson } from "./utils";
import { createElement } from "../../common";

const fetchStubs = {
  success: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: true,
          status: 200,
          statusText: "OK",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/api/submit",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(13)),
          json: () => ({ results: [{ a: 1 }] }),
        });
      }, 5);
    });
  },
  error: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: false,
          status: 500,
          statusText: "Internal Server Error",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/api/submit",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
          json: () => ({ message: "something broke" }),
        });
      }, 5);
    });
  },
};

const formHtml = `
        <form action="/api/submit" method="put">
            <!-- Simple primitives -->
            <input type="text" name="name" value="John Doe">
            <input type="email" name="email" value="j@doe.com">
            <input type="number" name="age" value="50">
            <input type="range" name="volume" min="0" max="100" value="20">
            <input type="tel" name="phone" value="123-456-7890">
            <input type="url" name="website" value="https://example.com">
            <input type="color" name="favoriteColor" value="#ff0000">
            <input type="password" name="password" value="secret">

            <!-- Checkbox -->
            <input type="checkbox" name="isAdmin" checked>
            <input type="checkbox" name="isModerator">

            <!-- Checkbox array -->
            <input type="checkbox" name="hobbies" value="reading" checked>
            <input type="checkbox" name="hobbies" value="cooking">
            <input type="checkbox" name="hobbies" value="gaming" checked>

            <!-- Radio -->
            <input type="radio" name="activity" value="running">
            <input type="radio" name="activity" value="swimming" checked>

            <!-- Datetimes -->
            <input type="date" name="birthday" value="1999-10-01">
            <input type="time" name="wakeupTime" value="08:00">
            <input type="datetime-local" name="meetingTime" value="2023-10-01T10:00">
            <input type="month" name="birthMonth" value="1999-10">
            <input type="week" name="birthWeek" value="1999-W40">

            <!-- Select -->
            <select name="country">
                <option value="USA">United States</option>
                <option value="CAN" selected>Canada</option>
                <option value="MEX">Mexico</option>
            </select>

            <!-- Select multiple -->
            <select name="languages" multiple>
                <option value="english" selected>English</option>
                <option value="french">French</option>
                <option value="spanish" selected>Spanish</option>
                <option value="german">German</option>
                <option value="chinese">Chinese</option>
            </select>

            <!-- Arrays -->
            <input type="text" name="tags[]" value="smart">
            <input type="text" name="tags[]" value="athletic">
            <input type="text" name="tags[]" value="kind">

            <!-- Nested -->
            <input type="text" name="address.city" value="Anytown">
            <input type="text" name="address.state" value="CA">
            <input type="number" name="address.zip" value="12345">
            <input type="number" name="address.coordinates[]" value="37.7749">
            <input type="number" name="address.coordinates[]" value="-122.4194">

            <!-- Disabled -->
            <input type="text" name="disabledValue" value="test" disabled>
            <button type="submit">Submit</button>
        </form>
    `;
const formJson = {
  name: "John Doe",
  email: "j@doe.com",
  age: 50,
  volume: 20,
  phone: "123-456-7890",
  website: "https://example.com",
  favoriteColor: "#ff0000",
  password: "secret",
  isAdmin: true,
  activity: "swimming",
  hobbies: ["reading", "gaming"],
  birthday: "1999-10-01",
  wakeupTime: "08:00",
  meetingTime: "2023-10-01T10:00",
  birthMonth: "1999-10",
  birthWeek: "1999-W40",
  country: "CAN",
  languages: ["english", "spanish"],
  tags: ["smart", "athletic", "kind"],
  disabledValue: "test",
  address: {
    city: "Anytown",
    state: "CA",
    zip: 12345,
    coordinates: [37.7749, -122.4194],
  },
};
describe("utils", () => {
  it("formToJson: converts form to json correctly", async () => {
    document.body.innerHTML = formHtml;
    const form = document.querySelector("form");
    const json = formToJson(form);
    expect(json).toEqual(formJson);
  });
})

describe("super-form", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });
  it("sets state attributes and submits properly", async () => {
    const superForm = createElement("super-form", {
      innerHTML: formHtml
    });
    const form = superForm.querySelector("form");
    document.body.appendChild(superForm);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);

    await waitForEvent(superForm, "super-form-submit", () => {
      form.dispatchEvent(new Event("submit", { bubbles: true }))
    });
    expect(superForm.isLoading).toBe(true);
    expect(superForm.isSuccess).toBe(false);
    expect(superForm.isError).toBe(false);
    expect(superForm.data).toEqual(undefined);
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:3000/api/submit",
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
        },
      })
    );
    // @ts-ignore
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toEqual(expect.objectContaining(formJson));
    await waitForEvent(superForm, "super-form-success");
    expect(superForm.isLoading).toBe(false);
    expect(superForm.isSuccess).toBe(true);
    expect(superForm.isError).toBe(false);
    expect(superForm.data?.body).toEqual({ results: [{ a: 1 }] });
  });

  it("handles fetch error", async () => {
    const superForm = createElement("super-form", {
      innerHTML: formHtml
    });
    const form = superForm.querySelector("form");
    document.body.appendChild(superForm);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.error as any);

    await waitForEvent(superForm, "super-form-submit", () => {
      form.dispatchEvent(new Event("submit", { bubbles: true }))
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:3000/api/submit",
      expect.objectContaining({
        method: "PUT",
        credentials: "include",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
        },
      })
    );
    expect(superForm.isLoading).toBe(true);
    expect(superForm.isSuccess).toBe(false);
    expect(superForm.isError).toBe(false);
    expect(superForm.data).toEqual(undefined);
    // @ts-ignore
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toEqual(expect.objectContaining(formJson));
    await waitForEvent(superForm, "super-form-error");
    expect(superForm.isLoading).toBe(false);
    expect(superForm.isSuccess).toBe(false);
    expect(superForm.isError).toBe(true);
    expect(superForm.data?.body).toEqual({ message: "something broke" });
  });

  it("interpolates params from its own attributes and merges them with GET request attributes", async () => {
    const superForm = createElement("super-form", {
      innerHTML: formHtml,
      attributes: {
        "param-user-id": "123",
        "param-xyz": "abc",
      }
    });
    const form = superForm.querySelector("form");
    // will override languages param
    form.setAttribute("action", "/api/users/:userId?test=:xyz&languages=what");
    form.setAttribute("method", "get");
    document.body.appendChild(superForm);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);
    await waitForEvent(superForm, "super-form-submit", () => {
      form.dispatchEvent(new Event("submit", { bubbles: true }));
    }
    );
    const calledUrl = new URL(fetchSpy.mock.calls[0][0] as URL);
    expect(calledUrl.pathname).toBe("/api/users/123");
    expect(calledUrl.searchParams.get("test")).toBe("abc");
    expect(calledUrl.searchParams.get("email")).toBe("j@doe.com");
    expect(JSON.parse(calledUrl.searchParams.get("languages") as string)).toEqual(["english", "spanish"]);
    console.log(calledUrl.searchParams.toString());
  });
});
