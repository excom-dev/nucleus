import { describe, expect, it, readFileRelative } from "@excom/nucleus-test";

const intro = readFileRelative(import.meta.url, "../docs/INTRODUCTION.md");
const section = intro.slice(
  intro.indexOf('<section class="sponsors">'),
  intro.indexOf("</section>"),
);

describe("introduction sponsors", () => {
  it("links each sponsor out safely", () => {
    for (const href of [
      "https://github.com",
      "https://store.steampowered.com/app/286160/Tabletop_Simulator/",
    ]) {
      expect(section).toMatch(
        new RegExp(`<a href="${href}" target="_blank" rel="noopener"`),
      );
    }
  });

  it("names both logos for assistive tech", () => {
    expect(section).toContain('aria-label="GitHub"');
    expect(section).toContain(
      'aria-label="Tabletop Simulator by Berserk Games"',
    );
  });

  it("keeps the open slot and the call to action on the sponsors page", () => {
    expect(section.match(/https:\/\/github\.com\/sponsors\/excom-dev/g)).toHaveLength(2);
    expect(section).toContain("Your logo here");
  });
});
