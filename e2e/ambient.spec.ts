import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { WALLPAPER_BLOCKERS } from "../src/lib/ambient";

async function openTerminal(page: Page) {
  await page.goto("/?view=desktop");
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  await expect(page.locator("html")).toHaveAttribute(
    "data-desktop-ready",
    "true"
  );
  await page.evaluate(() => globalThis.document.fonts.ready);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page
    .locator("#os-menu")
    .getByRole("button", { name: /^Terminal/ })
    .click();
  await expect(
    page.getByRole("region", { name: "Terminal", exact: true })
  ).toBeVisible();
  await expect(log(page)).toContainText("timothybrits.co.za");
  await expect(input(page)).toBeFocused();
}

const log = (page: Page) => page.getByRole("log", { name: "Terminal output" });
const input = (page: Page) => page.getByRole("textbox", { name: "Command" });

async function run(page: Page, command: string) {
  await input(page).fill(command);
  await input(page).press("Enter");
}

function windowStates(page: Page) {
  return page.evaluate(() =>
    [...globalThis.document.querySelectorAll<HTMLElement>("[data-window]")].map(
      (item) => [
        item.id,
        item.hidden,
        item.classList.contains("is-maximised"),
        item.classList.contains("is-active"),
      ]
    )
  );
}

const html = (page: Page) => page.locator("html");
const SEQUENCE = { timeout: 20_000 };

test.describe("rm -rf", () => {
  test("falls apart, panics, recovers and changes nothing", async ({
    page,
  }) => {
    await openTerminal(page);
    const before = await windowStates(page);
    const storage = await page.evaluate(() =>
      JSON.stringify({ ...globalThis.localStorage })
    );
    await run(page, "rm -rf /");
    await expect(html(page)).toHaveClass(/is-wiping/);
    await expect(log(page)).toContainText("removed 'writing/");
    await expect(html(page)).toHaveClass(/is-crumbling/, SEQUENCE);
    await expect(page.locator(".wipe-screen")).toContainText(
      "Petrichor panic: not syncing: nothing left to render",
      SEQUENCE
    );
    await expect(page.locator(".wipe-screen")).toContainText(
      "Restoring from backup",
      SEQUENCE
    );
    await expect(html(page)).not.toHaveClass(/is-wiping/, SEQUENCE);
    await expect(page.locator(".wipe-screen")).toHaveCount(0);
    await expect(log(page)).toContainText("Just kidding. Nothing was harmed.");
    await expect(page.locator("[data-desktop-status]")).toHaveText(
      "Pretend deletion over. Everything is back."
    );
    await expect(input(page)).toBeFocused();
    expect(await windowStates(page)).toEqual(before);
    expect(
      await page.evaluate(() => JSON.stringify({ ...globalThis.localStorage }))
    ).toBe(storage);
  });

  test("Escape skips straight to the recovered desktop", async ({ page }) => {
    await openTerminal(page);
    const before = await windowStates(page);
    await run(page, "sudo rm -rf /");
    await expect(html(page)).toHaveClass(/is-wiping/);
    await expect(log(page)).toContainText("[sudo] password for visitor");
    await page.keyboard.press("Escape");
    await expect(html(page)).not.toHaveClass(/is-wiping/);
    await expect(page.locator(".wipe-screen")).toHaveCount(0);
    await expect(log(page)).toContainText("Just kidding. Nothing was harmed.");
    await expect(input(page)).toBeFocused();
    expect(await windowStates(page)).toEqual(before);
  });

  test("a click skips it and never reaches what is underneath", async ({
    page,
  }) => {
    await openTerminal(page);
    const about = page.locator("#window-welcome");
    await expect(about).toBeVisible();
    await run(page, "rm -rf ~/*");
    await expect(html(page)).toHaveClass(/is-wiping/);
    const close = await about.locator("[data-close]").boundingBox();
    expect(close).not.toBeNull();
    await page.mouse.click(
      (close?.x ?? 0) + (close?.width ?? 0) / 2,
      (close?.y ?? 0) + (close?.height ?? 0) / 2
    );
    await expect(html(page)).not.toHaveClass(/is-wiping/);
    await expect(about).toBeVisible();
    await expect(log(page)).toContainText("Just kidding");
  });

  test("shows only text when the system asks for less motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTerminal(page);
    await run(page, "rm -rf /");
    await expect(log(page)).toContainText("Restoring from backup... done.");
    await expect(log(page)).toContainText("Just kidding. Nothing was harmed.");
    await expect(html(page)).not.toHaveClass(/is-wiping/);
    await expect(page.locator(".wipe-screen")).toHaveCount(0);
  });

  test("other removals get a tame error", async ({ page }) => {
    await openTerminal(page);
    await run(page, "rm pages/now.md");
    await expect(log(page)).toContainText("Permission denied");
    await run(page, "rm -rf writing");
    await expect(log(page)).toContainText("those are staying");
  });
});

test.describe("Mico", () => {
  test("mico prints the profile and the commands answer warmly", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "mico");
    await expect(log(page)).toContainText("Pekingese and Maltese");
    await expect(log(page)).toContainText(/about \d+ years old/);
    await run(page, "pet mico");
    await expect(log(page)).toContainText("His tail wags.");
    await run(page, "pet mico");
    await expect(log(page)).toContainText("He leans into it.");
    await run(page, "sit");
    await expect(log(page)).toContainText("couch");
    await run(page, "good boy");
    await expect(log(page)).toContainText("very much loved");
  });

  test("stays out of help but Tab finishes it", async ({ page }) => {
    await openTerminal(page);
    await run(page, "help");
    await expect(log(page)).toContainText("Tab completes");
    await expect(log(page)).not.toContainText("mico");
    await input(page).fill("mi");
    await input(page).press("Tab");
    await expect(input(page)).toHaveValue("mico ");
  });

  test("a sleeping dog curls up after a minute of stillness and wakes on movement", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    await expect(page.locator(".sleeping-dog")).toHaveCount(0);
    await page.clock.runFor(61_000);
    const dog = page.locator(".sleeping-dog");
    await expect(dog).toHaveCount(1);
    await expect(dog).toHaveAttribute("aria-hidden", "true");
    await expect(dog).toHaveCSS("pointer-events", "none");
    await expect(dog).toHaveClass(/is-visible/);
    await page.mouse.move(300, 300);
    await expect(dog).toHaveCount(0);
  });

  test("the sleeping dog never comes in plain view or under reduced motion", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/?view=plain");
    await expect(html(page)).toHaveAttribute("data-view", "plain");
    await page.clock.runFor(70_000);
    await expect(page.locator(".sleeping-dog")).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    await page.clock.runFor(70_000);
    await expect(page.locator(".sleeping-dog")).toHaveCount(0);
  });
});

async function bareWallpaperPoint(page: Page) {
  return page.evaluate((blockers) => {
    for (let y = 40; y < globalThis.innerHeight - 60; y += 20) {
      for (let x = 20; x < globalThis.innerWidth - 20; x += 20) {
        const hit = globalThis.document.elementFromPoint(x, y);
        if (hit && !hit.closest(blockers)) {
          return { x, y };
        }
      }
    }
    return null;
  }, WALLPAPER_BLOCKERS);
}

test.describe("wallpaper", () => {
  test("takes a mood from the local hour and re-reads it every ten minutes", async ({
    page,
  }) => {
    await page.clock.install({ time: new Date(2026, 11, 6, 6, 0) });
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    await expect(html(page)).toHaveAttribute("data-time", "dawn");
    await expect(html(page)).toHaveCSS("background-color", "rgb(61, 74, 98)");
    await page.clock.runFor(2 * 60 * 60 * 1000 + 11 * 60 * 1000);
    await expect(html(page)).toHaveAttribute("data-time", "day");
    await expect(html(page)).toHaveCSS("background-color", "rgb(13, 58, 69)");
    await page.clock.runFor(10 * 60 * 60 * 1000);
    await expect(html(page)).toHaveAttribute("data-time", "dusk");
    await expect(html(page)).toHaveCSS("background-color", "rgb(46, 31, 88)");
    await page.clock.runFor(3 * 60 * 60 * 1000);
    await expect(html(page)).toHaveAttribute("data-time", "night");
    await expect(html(page)).toHaveCSS("background-color", "rgb(4, 20, 27)");
  });

  test("a tap on the bare wallpaper makes one ripple, a tap on a window none", async ({
    page,
  }) => {
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    const ripples = page.locator(".wallpaper-ripple");
    const about = await page.locator("#window-welcome").boundingBox();
    expect(about).not.toBeNull();
    await page.mouse.click((about?.x ?? 0) + 30, (about?.y ?? 0) + 60);
    await expect(ripples).toHaveCount(0);
    const point = await bareWallpaperPoint(page);
    expect(point).not.toBeNull();
    await page.mouse.click(point?.x ?? 0, point?.y ?? 0);
    await expect(ripples).toHaveCount(1);
    await expect(ripples.first()).toHaveCSS("pointer-events", "none");
    await expect(ripples).toHaveCount(0);
  });

  test("never keeps more than six ripples alive", async ({ page }) => {
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    const alive = await page.evaluate(() => {
      for (let i = 0; i < 9; i += 1) {
        globalThis.document.body.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            clientX: 300 + i,
            clientY: 300,
          })
        );
      }
      return globalThis.document.querySelectorAll(".wallpaper-ripple").length;
    });
    expect(alive).toBe(6);
  });

  test("makes no ripple in plain view or under reduced motion", async ({
    page,
  }) => {
    await page.goto("/?view=plain");
    await expect(html(page)).toHaveAttribute("data-view", "plain");
    await page.mouse.click(5, 300);
    await expect(page.locator(".wallpaper-ripple")).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?view=desktop");
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    const made = await page.evaluate(() => {
      globalThis.document.body.dispatchEvent(
        new MouseEvent("click", { bubbles: true, clientX: 300, clientY: 300 })
      );
      return globalThis.document.querySelectorAll(".wallpaper-ripple").length;
    });
    expect(made).toBe(0);
  });
});

const bell = (page: Page) =>
  page.getByRole("button", { name: /^Notifications/ });
const popover = (page: Page) => page.locator("#notif-popover");

async function openDesktop(page: Page) {
  await page.goto("/?view=desktop");
  await expect(html(page)).toHaveAttribute("data-view", "desktop");
  await expect(bell(page)).toBeVisible();
}

test.describe("notifications", () => {
  test("shows one update on a first visit and lists it as writing", async ({
    page,
  }) => {
    await openDesktop(page);
    await expect(bell(page)).toHaveAccessibleName("Notifications 1 update");
    await expect(page.locator("[data-notif-count]")).toHaveText("1");
    await expect(bell(page)).toHaveAttribute("aria-expanded", "false");
    await bell(page).click();
    await expect(bell(page)).toHaveAttribute("aria-expanded", "true");
    await expect(popover(page)).toBeVisible();
    const items = popover(page).getByRole("link", { name: /^Writing: / });
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute("href", /^\/blog\/[^/]+$/);
  });

  test("Escape closes it and returns focus to the bell", async ({ page }) => {
    await openDesktop(page);
    await bell(page).click();
    await expect(popover(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(popover(page)).toBeHidden();
    await expect(bell(page)).toBeFocused();
    await expect(bell(page)).toHaveAttribute("aria-expanded", "false");
  });

  test("Mark all as read clears the badge and the choice survives a reload", async ({
    page,
  }) => {
    await openDesktop(page);
    await page.evaluate(() =>
      globalThis.localStorage.setItem("timothybrits-seen-posts", "[]")
    );
    await page.reload();
    await expect(bell(page)).toHaveAccessibleName(/Notifications \d+ updates/);
    await bell(page).click();
    await popover(page)
      .getByRole("button", { name: "Mark all as read" })
      .click();
    await expect(popover(page)).toContainText("You are up to date.");
    await expect(page.locator("[data-notif-count]")).toBeHidden();
    await expect(bell(page)).toHaveAccessibleName("Notifications");
    await expect(page.locator("[data-desktop-status]")).toHaveText(
      "All updates marked as read"
    );
    await page.reload();
    await expect(bell(page)).toHaveAccessibleName("Notifications");
    await expect(page.locator("[data-notif-count]")).toBeHidden();
    await bell(page).click();
    await expect(popover(page)).toContainText("You are up to date.");
  });

  test("following an update marks it as seen", async ({ page }) => {
    await openDesktop(page);
    await bell(page).click();
    const link = popover(page).getByRole("link", { name: /^Writing: / });
    const href = (await link.getAttribute("href")) ?? "";
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(html(page)).toHaveAttribute("data-view", "desktop");
    const stored = await page.evaluate(() =>
      globalThis.localStorage.getItem("timothybrits-seen-posts")
    );
    expect(stored).toContain(href.replace("/blog/", ""));
    await expect(page.locator("[data-notif-count]")).toBeHidden();
  });

  test("works when storage throws", async ({ page }) => {
    await page.addInitScript(() => {
      const fail = () => {
        throw new Error("storage is off");
      };
      Object.defineProperty(globalThis, "localStorage", {
        get: () => ({ getItem: fail, setItem: fail, removeItem: fail }),
      });
    });
    await page.goto("/?view=desktop");
    await expect(bell(page)).toBeVisible();
    await expect(bell(page)).toHaveAccessibleName("Notifications 1 update");
    await bell(page).click();
    await popover(page)
      .getByRole("button", { name: "Mark all as read" })
      .click();
    await expect(popover(page)).toContainText("You are up to date.");
    await expect(bell(page)).toHaveAccessibleName("Notifications");
  });

  test("has no accessibility violations with the popover open", async ({
    page,
  }) => {
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await openDesktop(page);
      await bell(page).click();
      await expect(popover(page)).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations).toEqual([]);
    }
  });

  test("is a 44px target on a phone and the panel does not overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openDesktop(page);
    const box = await bell(page).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    const overflow = await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth - globalThis.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
