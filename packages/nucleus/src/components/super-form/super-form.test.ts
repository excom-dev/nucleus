// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import "./define";
import { formToJson } from "./utils";

describe("super-form", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("utility: formToJson", async () => {
    document.body.innerHTML = `
        <form>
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
        </form>
    `;
    const form = document.querySelector("form");
    const json = formToJson(form);
    expect(json).toEqual({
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
    });
  });
});
