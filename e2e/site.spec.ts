import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { BELLA_LINE, KONAMI } from "../src/lib/easter-eggs";
import { FIELD_NOTES } from "../src/lib/field-notes";
import { LANDMARKS, plateName } from "../src/lib/island";

const PAGES = [
  "/",
  "/work",
  "/projects",
  "/projects/mapcairn",
  "/projects/geolint",
  "/blog",
  "/blog/tags",
  "/blog/coldest-summer-we-have-left",
  "/blog/geolint",
  "/blog/remark-smartypants",
  "/now",
  "/shelf",
  "/uses",
  "/malak",
  "/this-page-does-not-exist",
];

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

test.describe("navigation and focus", () => {
  test("the skip link is the first tab stop and moves focus to main", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });

  test("the main nav lists the sections, with no Home link", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link")
    ).toHaveText(["Work", "Projects", "Writing", "Now"]);
    await expect(page.locator(".site-brand")).toHaveAttribute("href", "/");
  });

  test("the main nav marks the current page", async ({ page }) => {
    await page.goto("/projects/mapcairn");
    const current = page
      .getByRole("navigation", { name: "Main" })
      .locator('[aria-current="page"]');
    await expect(current).toHaveText("Projects");
    await page.goto("/now");
    await expect(current).toHaveText("Now");
    await page.goto("/blog/coldest-summer-we-have-left");
    await expect(current).toHaveText("Writing");
    await page.goto("/");
    await expect(current).toHaveCount(0);
    await page.goto("/shelf");
    await expect(current).toHaveCount(0);
    await expect(
      page
        .getByRole("navigation", { name: "More" })
        .locator('[aria-current="page"]')
    ).toHaveText("Shelf");
  });

  for (const width of [320, 390]) {
    test(`the shelf's landmarks are compact rows that never overlap at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/shelf");
      const links = page
        .getByRole("navigation", { name: "On the shelf" })
        .getByRole("link");
      await expect(links).toHaveCount(5);
      const rows = await links.evaluateAll((elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect();
          const name = element
            .querySelector(".shelf-map-name")
            ?.getBoundingClientRect();
          return {
            top: box.top,
            bottom: box.bottom,
            left: box.left,
            name: name?.height ?? 0,
          };
        })
      );
      rows.forEach((row, index) => {
        expect(row.bottom - row.top).toBeLessThanOrEqual(64);
        expect(row.name).toBeLessThan(30);
        const next = rows[index + 1];
        if (next) {
          expect(next.left).toBe(row.left);
          expect(next.top).toBeGreaterThanOrEqual(row.bottom);
        }
      });
    });
  }

  test("the main nav fits on one line on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");
    const tops = await page
      .locator(".site-header nav a")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
  });

  test("every nav link leads somewhere that exists", async ({ page }) => {
    await page.goto("/");
    const links = page
      .getByRole("navigation", { name: /^(Main|More)$/ })
      .getByRole("link");
    const hrefs = await links.evaluateAll((els) =>
      els.map((el) => (el as HTMLAnchorElement).getAttribute("href"))
    );
    expect(hrefs.length).toBeGreaterThanOrEqual(8);
    for (const href of hrefs) {
      const response = await page.request.get(href as string);
      expect(response.status(), href as string).toBe(200);
    }
  });

  test("Malak is linked from the footer, not the home page body", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("main").getByRole("link", { name: "Malak" })
    ).toHaveCount(0);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "Malak" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Malak");
  });
});

test.describe("code blocks", () => {
  test("every code block has a copy button that copies its text", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/projects/mapcairn");
    const block = page.locator(".code-block").first();
    await block.getByRole("button", { name: "Copy code" }).click();
    await expect(block.getByRole("button")).toHaveText("Copied!");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(await block.locator("code").textContent());
  });

  test("a post's code blocks get copy buttons too", async ({ page }) => {
    await page.goto("/blog/geolint");
    await expect(
      page.locator(".code-block").first().getByRole("button")
    ).toHaveText("Copy");
  });

  test("the copy button stays put when the code scrolls sideways", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/projects/geolint");
    const block = page.locator(".code-block").first();
    const button = block.getByRole("button", { name: "Copy code" });
    const before = await button.boundingBox();
    await block.locator("pre").evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    expect(await button.boundingBox()).toEqual(before);
  });

  test("a code block that scrolls sideways fades at the edge it can scroll towards", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/projects/geolint");
    const scroller = page.locator(".code-scroll").first();
    await expect(scroller).toHaveAttribute("data-more-end", "");
    await expect(scroller).not.toHaveAttribute("data-more-start", "");
    await scroller.locator("pre").evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect(scroller).toHaveAttribute("data-more-start", "");
    await expect(scroller).not.toHaveAttribute("data-more-end", "");
  });

  test("a code block that fits has no fade", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/projects/geolint");
    const scroller = page.locator(".code-scroll").first();
    await expect(scroller.locator("pre")).toBeVisible();
    await expect(scroller).not.toHaveAttribute("data-more-end", "");
    await expect(scroller).not.toHaveAttribute("data-more-start", "");
  });

  test("a code block uses more than the reading measure on a desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/projects/mapcairn");
    const [block, paragraph] = await Promise.all([
      page.locator(".page > .code-block").first().boundingBox(),
      page.locator(".page > p").first().boundingBox(),
    ]);
    expect(block?.width).toBeGreaterThan(paragraph?.width ?? Infinity);
  });
});

test.describe("layout", () => {
  for (const width of [320, 390, 768, 1280]) {
    test(`nothing scrolls sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/blog", "/blog/coldest-summer-we-have-left"]) {
        await page.goto(path);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        );
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }

  test("links and buttons in the chrome are at least 44px tall on a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const targets = page.locator(
      ".site-header nav a, .site-footer a, .app-button, .app-actions a"
    );
    const heights = await targets.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().height)
    );
    expect(heights.length).toBeGreaterThan(10);
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
  });

  test("tag links and post navigation are named and at least 44px tall", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    for (const path of ["/blog", "/blog/tags", "/blog/hello-world"]) {
      await page.goto(path);
      const heights = await page
        .locator(".post-tags a, .tag-title, .post-nav-link")
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().height)
        );
      expect(heights.length, path).toBeGreaterThan(0);
      for (const height of heights)
        expect(height, path).toBeGreaterThanOrEqual(44);
    }
    await expect(
      page.locator(".post-nav-link").first().locator(".meta-label")
    ).toHaveText(/Previous|Next/);
  });

  test("the coordinates leave the sheet strip on a phone only", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    await expect(page.locator(".sheet-strip .coordinates")).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator(".sheet-strip .coordinates")).toBeVisible();
  });

  test("the blog index lists a featured post once", async ({ page }) => {
    await page.goto("/blog");
    const hrefs = await page
      .locator(".post-title")
      .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    await expect(page.locator("#h-all")).toHaveText("More posts");
  });

  test("the post page shows reading progress as the page scrolls", async ({
    page,
  }) => {
    await page.goto("/blog/coldest-summer-we-have-left");
    const bar = page.locator("#reading-progress");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect
      .poll(() => bar.evaluate((el) => (el as HTMLElement).style.transform))
      .toMatch(/scaleX\(1\)/);
  });
});

test.describe("home page", () => {
  test("projects come first, then the island, writing and now", async ({
    page,
  }) => {
    await page.goto("/");
    const order = await page
      .locator("#h-projects, #h-island, #h-writing, #h-now")
      .evaluateAll((els) => els.map((el) => el.id));
    expect(order).toEqual(["h-projects", "h-island", "h-writing", "h-now"]);
    await expect(
      page.locator("#projects img[src='/img/mapcairn-playground.webp']")
    ).toHaveAttribute("width", "1280");
  });

  test("now shows two lines from the Now page and links to the rest", async ({
    page,
  }) => {
    await page.goto("/");
    const now = page.locator(".sheet-body.now");
    await expect(now.getByRole("heading", { level: 2 })).toHaveText([
      "What I’m doing",
      "What I’m reading",
    ]);
    await expect(
      now.getByRole("link", { name: "More on the Now page" })
    ).toHaveAttribute("href", "/now");
  });

  test("the email button opens a mail to the contact address", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Email me" })).toHaveAttribute(
      "href",
      /^mailto:/
    );
  });

  test("every badge is a link to a page that exists", async ({ page }) => {
    await page.goto("/");
    const badges = page.locator(".badges li");
    const links = page.locator(".badges li > a.badge");
    await expect(links).toHaveCount(await badges.count());
    const hrefs = await links.evaluateAll((els) =>
      els.map((el) => (el as HTMLAnchorElement).getAttribute("href"))
    );
    for (const href of hrefs) {
      const response = await page.request.get(href as string);
      expect(response.status(), href as string).toBe(200);
    }
  });
});

test.describe("tags", () => {
  test("a tag on one post is plain text and its old page redirects", async ({
    page,
  }) => {
    await page.goto("/blog/hello-world");
    const tags = page.locator(".post-tags").first();
    await expect(tags.getByRole("link", { name: "personal" })).toHaveAttribute(
      "href",
      "/blog/tags/personal"
    );
    await expect(tags.getByRole("link", { name: "meta" })).toHaveCount(0);
    await expect(tags).toContainText("meta");
    const old = await page.request.get("/blog/tags/meta", { maxRedirects: 0 });
    expect(old.status()).toBe(301);
    expect(old.headers().location).toMatch(/\/blog\/tags$/);
    expect((await page.request.get("/blog/tags/personal")).status()).toBe(200);
  });
});

test.describe("fonts", () => {
  test("both typefaces are served from the site and the reading face loads", async ({
    page,
  }) => {
    await page.goto("/");
    const faces = await page.evaluate(async () => {
      await document.fonts.ready;
      const found: { family: string; status: string }[] = [];
      document.fonts.forEach(({ family, status }) => {
        found.push({ family, status });
      });
      return found;
    });
    for (const name of ["Newsreader", "JetBrains Mono"]) {
      expect(
        faces.some(({ family }) => family.includes(name)),
        name
      ).toBe(true);
    }
    expect(
      faces.some(
        ({ family, status }) =>
          family.includes("Newsreader") && status === "loaded"
      )
    ).toBe(true);
  });
});

test.describe("schemes", () => {
  test("day is warm paper and night is a dark chart", async ({ browser }) => {
    for (const [scheme, expected] of [
      ["light", "rgb(244, 241, 234)"],
      ["dark", "rgb(23, 20, 31)"],
    ] as const) {
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      await page.goto("/");
      const background = await page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor
      );
      expect(background, scheme).toBe(expected);
      await context.close();
    }
  });

  test("forced colours still marks only the current page and keeps button borders", async ({
    browser,
  }) => {
    const context = await browser.newContext({ forcedColors: "active" });
    const page = await context.newPage();
    await page.goto("/now");
    const underlined = await page
      .locator(".site-header nav a")
      .evaluateAll((els) =>
        els
          .filter(
            (el) => getComputedStyle(el).textDecorationLine === "underline"
          )
          .map((el) => el.textContent)
      );
    expect(underlined).toEqual(["Now"]);
    await page.goto("/");
    const border = await page
      .locator(".app-button")
      .first()
      .evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(border).toBe("1px");
    await context.close();
  });

  test("reduced motion removes transitions", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    const duration = await page
      .locator(".app-button")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(["0s", "0.00001s", "1e-05s"]).toContain(duration);
    await context.close();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page still has all of its content", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Hi, I'm Timothy. I build GIS software and open-source mapping tools."
    );
    await expect(page.getByRole("heading", { name: "MapCairn" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See MapCairn" })
    ).toHaveAttribute("href", "/projects/mapcairn");
    await expect(page.getByRole("link", { name: "Email me" })).toHaveAttribute(
      "href",
      "/work#contact"
    );
    await expect(
      page.getByRole("link", { name: "Email", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "hear from you" })
    ).toBeVisible();
    await expect(page.locator("[data-sound]")).toBeHidden();
  });

  test("the observatory shows its sketch of three orbits and no button", async ({
    page,
  }) => {
    await page.goto("/shelf");
    await expect(page.locator(".three-body-sketch")).toBeVisible();
    await expect(page.locator("[data-three-body-toggle]")).toBeHidden();
  });
});

test.describe("easter eggs", () => {
  test("typing the hidden word plots the sheet, and a field does not", async ({
    page,
  }) => {
    await page.goto("/now");
    const strip = page.locator(".sheet-strip span").first();
    const label = await strip.textContent();
    await page.keyboard.type("Survey");
    await expect(page.locator("html")).toHaveClass(/plotting/);
    await expect(strip).toHaveText("Field book");
    await expect(strip).toHaveText(label ?? "", { timeout: 4000 });
    await expect(page.locator("html")).not.toHaveClass(/plotting/);
  });

  test("keystrokes in the search field are left alone", async ({ page }) => {
    await page.goto("/blog");
    await page.locator("input").first().click();
    await page.keyboard.type("survey");
    await expect(page.locator("html")).not.toHaveClass(/plotting/);
  });

  test("jacaranda petals fall in season only, and not with reduced motion", async ({
    browser,
  }) => {
    const visit = async (
      iso: string,
      reducedMotion: "reduce" | "no-preference"
    ) => {
      const context = await browser.newContext({ reducedMotion });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(iso));
      await page.goto("/");
      const count = await page.locator(".petals span").count();
      const violations = count ? await scan(page) : [];
      await context.close();
      return { count, violations };
    };
    const october = await visit("2026-10-20T10:00:00", "no-preference");
    expect(october.count).toBe(14);
    expect(october.violations).toEqual([]);
    expect((await visit("2026-12-07T10:00:00", "no-preference")).count).toBe(0);
    expect((await visit("2026-10-20T10:00:00", "reduce")).count).toBe(0);
  });

  test("the petals make one short pass a session, then are gone", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date("2026-10-20T10:00:00") });
    await page.goto("/");
    await expect(page.locator(".petals span")).toHaveCount(14);
    await expect(page.locator(".petals span").first()).toHaveCSS(
      "animation-iteration-count",
      "1"
    );
    await page.clock.runFor(5000);
    await expect(page.locator(".petals")).toHaveCount(0);
    await page.goto("/now");
    await expect(page.locator(".petals")).toHaveCount(0);
  });

  test("typing sophon sends three suns across, but not with reduced motion", async ({
    browser,
  }) => {
    const visit = async (reducedMotion: "reduce" | "no-preference") => {
      const context = await browser.newContext({ reducedMotion });
      const page = await context.newPage();
      await page.goto("/now");
      await page.keyboard.type("sophon");
      await expect(page.locator(".sheet-strip span").first()).toHaveText(
        "Chaotic era"
      );
      const suns = await page.locator(".suns .sun").count();
      await context.close();
      return suns;
    };
    expect(await visit("no-preference")).toBe(3);
    expect(await visit("reduce")).toBe(0);
  });

  test("cheat words add Simoleons to a balance", async ({ page }) => {
    await page.goto("/now");
    await page.keyboard.type("rosebud");
    const balance = page.locator("[data-simoleons]");
    await expect(balance).toHaveText("§1,000");
    await page.keyboard.type("motherlode");
    await expect(balance).toHaveText("§51,000");
  });

  test("a taunt number gets its reaction, and HK-47 answers to his name", async ({
    page,
  }) => {
    await page.goto("/now");
    await page.keyboard.type("11");
    const toast = page.locator(".egg-toast");
    await expect(toast).toContainText("Taunt 11");
    await expect(toast).toBeVisible();
    await expect(page.locator("[data-copy-status]")).toContainText("Taunt 11");
    await page.keyboard.press("Escape");
    await expect(toast).toBeHidden();
    await page.keyboard.type("hk47");
    await expect(toast).toContainText("meatbag");
    expect(await scan(page)).toEqual([]);
  });

  test("visiting the same page again and again is not a poke", async ({
    page,
  }) => {
    for (let i = 0; i < 6; i++) await page.goto("/work");
    await page.goto("/");
    await expect(page.locator(".egg-toast")).toHaveCount(0);
  });

  test("a landmark grumbles when its pictogram is poked five times quickly", async ({
    page,
  }) => {
    await page.goto("/");
    const harbour = page.locator('[data-landmark="harbour"] .landmark-body');
    for (let i = 0; i < 4; i++) await harbour.click();
    await expect(page.locator(".egg-toast")).toHaveCount(0);
    await harbour.click();
    await expect(page.locator(".egg-toast")).toContainText(
      "The harbour again?"
    );
    await expect(page).toHaveURL(/\/$/);
  });

  test("Space on a landmark's link pokes it, and Enter still follows it", async ({
    page,
  }) => {
    await page.goto("/");
    const link = page.getByRole("link", { name: "The keep, Strategy games" });
    await link.first().focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press("Space");
    await expect(page.locator("[data-copy-status]")).toContainText(
      "The keep again?"
    );
    await expect(page).toHaveURL(/\/$/);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/shelf#strategy$/);
  });

  test("the footer creature evolves as more pages are read", async ({
    page,
  }) => {
    await page.goto("/");
    const creature = page.locator("[data-creature]");
    await expect(creature).toHaveAttribute("data-stage", "0");
    for (const path of ["/now", "/work"]) await page.goto(path);
    await expect(creature).toHaveAttribute("data-stage", "1");
  });

  test("a chicken can wander past the greenhouse", async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0;
    });
    await page.clock.install();
    await page.goto("/");
    await page.clock.runFor(5000);
    await expect(page.locator(".island-map .chicken")).toHaveCount(1);
  });

  test("sound starts off, and the toggle is remembered", async ({ page }) => {
    await page.goto("/");
    const toggle = page.locator("[data-sound]");
    await expect(toggle).toHaveAccessibleName("Sound off");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Sound on");
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const box = await toggle.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("the observatory loads its three suns on a press and removes them on the next", async ({
    page,
  }) => {
    await page.goto("/shelf");
    const webgl = await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null
    );
    test.skip(
      !webgl,
      "this browser has no WebGL 2, so the button stays hidden"
    );
    const stage = page.locator("[data-three-body-stage]");
    const before = await stage.boundingBox();
    await expect(stage.locator("canvas")).toHaveCount(0);

    await page.getByRole("button", { name: "Watch three suns" }).click();
    const stop = page.getByRole("button", { name: "Stop the suns" });
    await expect(stop).toBeVisible();
    await expect(stop).toBeFocused();
    await expect(stage.locator("canvas")).toHaveCount(1);
    await expect(stage.locator("canvas")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    await expect(page.locator(".three-body-sketch")).toBeHidden();
    const after = await stage.boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
    expect(await scan(page)).toEqual([]);

    await stop.click();
    await expect(stage.locator("canvas")).toHaveCount(0);
    await expect(page.locator(".three-body-sketch")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Watch three suns" })
    ).toBeFocused();
  });

  test("a plumbob hovers over the island's house and glows when the house is pointed at", async ({
    page,
  }) => {
    await page.goto("/");
    const house = page.locator('[data-landmark="house"]');
    const plumbob = house.locator("[data-plumbob]");
    await expect(plumbob).toHaveCount(1);
    await expect(plumbob).toHaveAttribute("aria-hidden", "true");
    await expect(plumbob).toHaveClass(/no-print/);

    const walls = await house
      .locator(".landmark-body path")
      .first()
      .boundingBox();
    const gem = await plumbob.boundingBox();
    expect(walls).not.toBeNull();
    expect(gem).not.toBeNull();
    if (walls && gem) {
      expect(gem.y + gem.height).toBeLessThan(walls.y);
      expect(
        Math.abs(gem.x + gem.width / 2 - (walls.x + walls.width / 2))
      ).toBeLessThan(3);
    }

    await expect(plumbob).toHaveCSS("filter", "none");
    await page.locator('.island-list [data-place="house"] a').hover();
    await expect(plumbob).toHaveCSS("filter", /drop-shadow/);
  });

  test("the plumbob turns a couple of times and then rests", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".plumbob-spin")).toHaveCSS(
      "animation-iteration-count",
      "2"
    );
    await expect(page.locator(".plumbob-bob")).toHaveCSS(
      "animation-iteration-count",
      "4"
    );
  });

  test("the plumbob holds still with reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".plumbob-spin")).toHaveCSS(
      "animation-name",
      "none"
    );
    await context.close();
  });

  test("typing 1989 shows grandpa's globe for a while, and no taunt", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/now");
    await page.keyboard.type("1989");
    const globe = page.locator(".old-globe");
    await expect(globe).toBeVisible();
    await expect(globe).toHaveAttribute("aria-hidden", "true");
    await expect(globe).toContainText("Grandpa's globe, 1989");
    for (const name of ["USSR", "Yugoslavia", "South West Africa"]) {
      await expect(globe).toContainText(name);
    }
    await expect(page.locator("[data-copy-status]")).toHaveText(
      "The world in 1989"
    );
    expect(await scan(page)).toEqual([]);
    // The taunt number would have shown 700ms after the last digit.
    await page.clock.runFor(1000);
    await expect(page.locator(".egg-toast")).toContainText("The world in 1989");
    await expect(page.locator(".egg-toast")).not.toContainText("Taunt");
    await page.clock.runFor(7000);
    await expect(globe).toHaveCount(0);
    await page.keyboard.type("1989");
    await expect(globe).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(globe).toHaveCount(0);
  });

  test("the Konami code opens a star map whose planets link to the island's pages", async ({
    page,
  }) => {
    await page.goto("/now");
    const back = page.locator("main a").first();
    await back.focus();
    const enter = async () => {
      for (const key of KONAMI) {
        await page.keyboard.press(
          key.replace(/^arrow(\w)/, (_, c: string) => `Arrow${c.toUpperCase()}`)
        );
      }
    };
    await enter();
    const map = page.getByRole("dialog", { name: "Star map" });
    await expect(map).toBeVisible();
    await expect(map.getByRole("button", { name: "Close" })).toBeFocused();
    const links = map
      .getByRole("navigation", { name: "Planets" })
      .getByRole("link");
    await expect(links).toHaveCount(LANDMARKS.length);
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(map).toHaveCount(0);
    await expect(back).toBeFocused();
    await enter();
    await map.getByRole("heading", { name: "Star map" }).click();
    await expect(map).toBeVisible();
    await page.mouse.click(2, 2);
    await expect(map).toHaveCount(0);
    await enter();
    await map.getByRole("link", { name: "Writing", exact: true }).click();
    await expect(page).toHaveURL(/\/blog$/);
  });

  test("now and then the 404 page says Bella Goth isn't here either", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Math.random = () => 0;
    });
    await page.goto("/this-page-does-not-exist");
    await expect(page.locator('[data-role="404-message"]')).toHaveText(
      BELLA_LINE
    );
  });

  test("typing voxel rebuilds the raised island from cubes, and back", async ({
    page,
  }) => {
    await page.goto("/");
    const raise = page.locator("[data-island-raise]");
    const webgl = await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null
    );
    test.skip(!webgl, "WebGL is not available");
    const stage = page.locator("[data-island-stage]");
    await page.keyboard.type("voxel");
    await expect(stage).toHaveAttribute("data-raised");
    await expect(stage).toHaveAttribute("data-view", "voxel");
    await expect(raise).toHaveText("Flatten it");
    await page.keyboard.type("voxel");
    await expect(stage).not.toHaveAttribute("data-view");
    await raise.click();
    await expect(stage).not.toHaveAttribute("data-raised");
  });

  test("typing 2004 raises the island with bloom on, and back", async ({
    page,
  }) => {
    await page.goto("/");
    const webgl = await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null
    );
    test.skip(!webgl, "WebGL is not available");
    const stage = page.locator("[data-island-stage]");
    await page.keyboard.type("2004");
    await expect(stage).toHaveAttribute("data-raised");
    await expect(stage).toHaveAttribute("data-era", "2004");
    await expect(page.locator(".egg-toast")).toContainText("Bloom: maximum");
    await page.keyboard.type("2004");
    await expect(stage).not.toHaveAttribute("data-era");
  });

  test("a printed page ends with the sheet title block", async ({ page }) => {
    await page.goto("/now");
    await page.emulateMedia({ media: "print" });
    const block = page.locator(".print-block");
    await expect(block).toBeVisible();
    await expect(block).toContainText("Scale 1:1");
    await page.emulateMedia({ media: "screen" });
    await expect(block).toBeHidden();
  });
});

test.describe("the island", () => {
  test("every plate is a named link a keyboard can reach, tall enough to tap", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/");
    const plates = page
      .getByRole("list", { name: "Places on the map" })
      .getByRole("link");
    await expect(plates).toHaveCount(LANDMARKS.length);
    for (const [index, landmark] of LANDMARKS.entries()) {
      const plate = plates.nth(index);
      await expect(plate).toHaveAccessibleName(landmark.short);
      await expect(plate).not.toHaveAttribute("tabindex", "-1");
      const box = await plate.boundingBox();
      expect(box?.height ?? 0, landmark.id).toBeGreaterThanOrEqual(24);
    }
    await plates.first().focus();
    await expect(plates.first()).toBeFocused();

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const [index, landmark] of LANDMARKS.entries()) {
      await expect(plates.nth(index)).toHaveAccessibleName(plateName(landmark));
    }
  });

  test("on the narrowest phone the list links every place instead of the plates", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/");
    await expect(
      page.getByRole("list", { name: "Places on the map" })
    ).toBeHidden();
    await expect(
      page
        .getByRole("list", { name: "Every place, with what is there" })
        .getByRole("link")
    ).toHaveCount(LANDMARKS.length);
  });

  test("the list names each place and its page with a pause between", async ({
    page,
  }) => {
    await page.goto("/");
    const list = page.getByRole("list", {
      name: "Every place, with what is there",
    });
    await expect(list.getByRole("link")).toHaveCount(LANDMARKS.length);
    await expect(list.getByRole("link").first()).toHaveAccessibleName(
      "The harbour, Work"
    );
  });

  test("visited places get a tick and nothing is greyed out", async ({
    page,
  }) => {
    await page.goto("/work");
    await page.goto("/");
    await expect(page.locator("[data-explored]")).toHaveText(
      `Explored 1 of ${LANDMARKS.length}`
    );
    const harbour = page.locator('.island-list [data-place="harbour"]');
    await expect(harbour).toHaveClass(/visited/);
    await expect(harbour.locator(".tick")).toBeVisible();
    await expect(
      page.locator('.island-list [data-place="library"] .tick')
    ).toBeHidden();
    await expect(page.locator("[data-fog]")).toHaveCount(0);
    for (const plate of await page.locator(".plate").all()) {
      await expect(plate).toHaveCSS("opacity", "1");
      await expect(plate).toHaveCSS("border-top-style", "solid");
    }
  });

  test("raising the island keeps focus on its button", async ({ page }) => {
    await page.goto("/");
    const webgl = await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null
    );
    test.skip(!webgl, "WebGL is not available");
    await page.getByRole("button", { name: "Raise the island" }).click();
    const flatten = page.getByRole("button", { name: "Flatten it" });
    await expect(flatten).toBeFocused();
    await expect(page.locator("[data-island-stage]")).toHaveAttribute(
      "data-raised"
    );
    await flatten.click();
    await expect(
      page.getByRole("button", { name: "Raise the island" })
    ).toBeFocused();
  });

  test("without a WebGL context the button explains and hands focus on", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
          return type === "webgl2"
            ? null
            : Reflect.apply(original, this, [type, ...rest]);
        },
      });
    });
    await page.goto("/");
    const raise = page.getByRole("button", { name: "Raise the island" });
    await raise.focus();
    await page.keyboard.press("Enter");
    await expect(raise).toBeHidden();
    await expect(page.locator("#h-island")).toBeFocused();
    await expect(page.locator("[data-copy-status]")).toContainText(
      "can't draw the island in 3D"
    );
  });
});

test.describe("field note", () => {
  const fixRandom = (page: Page, value: number) =>
    page.addInitScript((r) => {
      Math.random = () => r;
    }, value);

  test("the home page shows one note from the pool, away from the footer", async ({
    page,
  }) => {
    await page.goto("/");
    const note = page.locator("[data-field-note]");
    await expect(note).toBeVisible();
    expect(FIELD_NOTES).toContain(
      (await note.locator(".field-note-text").textContent()) ?? ""
    );
    await expect(page.locator("footer [data-field-note]")).toHaveCount(0);
  });

  test("other pages have no note, and do not download the notes", async ({
    page,
  }) => {
    const scripts: Promise<string>[] = [];
    page.on("response", (response) => {
      if (response.url().endsWith(".js")) scripts.push(response.text());
    });
    await page.goto("/now");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-field-note]")).toHaveCount(0);
    const note = FIELD_NOTES[0] as string;
    for (const body of await Promise.all(scripts)) {
      expect(body).not.toContain(note);
    }
  });

  test("without JavaScript it stays empty and hidden", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("[data-field-note]")).toBeHidden();
    await expect(page.locator(".field-note-text")).toHaveText("");
    await context.close();
  });

  test("the next visit in a session shows a different note", async ({
    page,
  }) => {
    await fixRandom(page, 0);
    await page.goto("/");
    const first = await page.locator(".field-note-text").textContent();
    await page.goto("/now");
    await page.goto("/");
    const second = await page.locator(".field-note-text").textContent();
    expect(second).not.toBe(first);
  });

  for (const width of [320, 390, 768, 1280]) {
    test(`filling it in moves nothing at ${width}px, whichever note it is`, async ({
      browser,
    }) => {
      const top = (page: Page) =>
        page
          .locator("#projects")
          .evaluate((el) => el.getBoundingClientRect().top + scrollY);
      const viewport = { width, height: 900 };

      const bare = await browser.newContext({
        viewport,
        javaScriptEnabled: false,
      });
      const barePage = await bare.newPage();
      await barePage.goto("/");
      const before = await top(barePage);
      await bare.close();

      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto("/");
      await expect(page.locator("[data-field-note]")).toBeVisible();
      const tops = await page.evaluate((notes) => {
        const text = document.querySelector(".field-note-text");
        const section = document.querySelector("#projects");
        if (!text || !section) return [];
        return notes.map((note) => {
          text.textContent = note;
          return section.getBoundingClientRect().top + scrollY;
        });
      }, FIELD_NOTES as string[]);
      expect(tops).toHaveLength(FIELD_NOTES.length);
      for (const t of tops) expect(Math.abs(t - before)).toBeLessThan(0.5);
      await context.close();
    });
  }
});

test.describe("search", () => {
  test("Pagefind loads only when the search box is used, and keeps what was typed", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("/blog");
    await page.waitForLoadState("networkidle");
    expect(requests.filter((url) => url.includes("/pagefind/"))).toEqual([]);
    await expect(page.locator("pagefind-searchbox")).toHaveCount(0);

    const stand = page.getByRole("searchbox", { name: "Search posts" });
    await stand.focus();
    await page.keyboard.type("sum");
    const input = page.locator("input.pf-searchbox-input");
    await expect(input).toBeFocused();
    await page.keyboard.type("mer");
    await expect(input).toHaveValue("summer");
    await expect(stand).toHaveCount(0);
    await expect(
      page.locator(".pf-searchbox-dropdown mark").first()
    ).toBeVisible();
  });

  test("without JavaScript the search box stays out of the way", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/blog");
    await expect(page.locator("[data-search-stand]")).toBeHidden();
    await expect(page.locator(".post-title").first()).toBeVisible();
    await context.close();
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`results with highlighted matches pass axe in ${colorScheme}`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ colorScheme });
      const page = await context.newPage();
      await page.goto("/blog");
      await page.getByRole("searchbox", { name: "Search posts" }).click();
      await page.locator("input.pf-searchbox-input").fill("summer");
      await expect(
        page.locator(".pf-searchbox-dropdown mark").first()
      ).toBeVisible();
      expect(await scan(page)).toEqual([]);
      await context.close();
    });
  }
});

test.describe("link previews", () => {
  for (const path of PAGES) {
    test(`${path} has a large social image that resolves`, async ({
      page,
      request,
    }) => {
      await page.goto(path);
      const image = await page
        .locator('meta[property="og:image"]')
        .getAttribute("content");
      expect(image, "og:image").toMatch(/^https:\/\/.+\/og\/.+\.png$/);
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        "content",
        "summary_large_image"
      );
      const response = await request.get(new URL(image ?? "").pathname);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/png");
    });
  }

  test("the 404 page claims no address of its own", async ({ page }) => {
    await page.goto("/this-page-does-not-exist");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
  });
});

test.describe("agent-readable copies", () => {
  test("a post links its Markdown copy, which resolves", async ({
    page,
    request,
  }) => {
    await page.goto("/blog/age-of-empires-ii");
    const href = await page
      .locator('link[rel="alternate"][type="text/markdown"][href$=".md"]')
      .getAttribute("href");
    expect(href).toBe("/blog/age-of-empires-ii.md");
    const response = await request.get(href ?? "");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/markdown");
    expect(await response.text()).toMatch(/^# .+\n\n> /);
  });

  test("every page points to llms.txt from its head and footer", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator('head link[rel="alternate"][href="/llms.txt"]')
    ).toHaveAttribute("type", "text/markdown");
    await expect(page.locator('footer a[href="/llms.txt"]')).toBeVisible();
  });

  test("a page answers Accept: text/markdown with its Markdown copy", async ({
    request,
  }) => {
    for (const path of ["/", "/now", "/blog", "/blog/age-of-empires-ii"]) {
      const response = await request.get(path, {
        headers: { Accept: "text/markdown" },
      });
      expect(response.status(), path).toBe(200);
      expect(response.headers()["content-type"], path).toContain(
        "text/markdown"
      );
      expect(response.headers().vary, path).toContain("Accept");
      expect(await response.text(), path).toMatch(/^# /);
    }
  });

  test("redirects and trailing slashes still redirect", async ({ request }) => {
    for (const [from, to] of [
      ["/1999", "/"],
      ["/blog/local-elections-4-november", "/blog"],
      ["/now/", "/now"],
    ]) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect([301, 302, 307, 308], from).toContain(response.status());
      expect(response.headers().location, from).toBe(to);
    }
  });

  test("the health check and unknown paths still answer", async ({
    request,
  }) => {
    expect((await request.get("/health")).status()).toBe(200);
    expect((await request.get("/no-such-page")).status()).toBe(404);
  });

  test("the same URL still serves HTML to a browser", async ({ request }) => {
    const response = await request.get("/now", {
      headers: { Accept: "text/html,application/xhtml+xml" },
    });
    expect(response.headers()["content-type"]).toContain("text/html");
    expect(response.headers().vary).toContain("Accept");
  });

  test("llms.txt links the copies and llms-full.txt holds the posts", async ({
    request,
  }) => {
    const index = await (await request.get("/llms.txt")).text();
    expect(index).toContain("/blog/age-of-empires-ii.md)");
    expect(index).toContain("/llms-full.txt)");
    const full = await request.get("/llms-full.txt");
    expect(full.status()).toBe(200);
    expect(await full.text()).toContain("## ");
  });
});

test.describe("accessibility scans", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const width of [320, 1280]) {
      test(`axe finds nothing in ${colorScheme} at ${width}px`, async ({
        browser,
      }) => {
        const context = await browser.newContext({
          colorScheme,
          viewport: { width, height: 900 },
        });
        const page = await context.newPage();
        for (const path of PAGES) {
          await page.goto(path);
          expect(await scan(page), path).toEqual([]);
        }
        await context.close();
      });
    }
  }
});
