import { expect, type Page, test } from "@playwright/test";

async function openTerminal(page: Page) {
  await page.goto("/?view=desktop");
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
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
