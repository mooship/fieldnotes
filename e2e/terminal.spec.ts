import AxeBuilder from "@axe-core/playwright";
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
  await expect(
    page.getByRole("log", { name: "Terminal output" })
  ).toContainText("timothybrits.co.za");
}

const log = (page: Page) => page.getByRole("log", { name: "Terminal output" });
const input = (page: Page) => page.getByRole("textbox", { name: "Command" });

async function run(page: Page, command: string) {
  await input(page).fill(command);
  await input(page).press("Enter");
}

test.describe("on a desktop", () => {
  test("opens with the banner and a focused prompt", async ({ page }) => {
    await openTerminal(page);
    await expect(log(page)).toContainText("timothybrits.co.za");
    await expect(log(page)).toContainText("Astro on Cloudflare Workers");
    await expect(log(page)).toContainText("Programs");
    await expect(input(page)).toBeFocused();
    await expect(page.locator("[data-term-prompt]")).toHaveText(
      "visitor@petrichor:~$"
    );
  });

  test("moves through the virtual filesystem and opens pages", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "cd writing");
    await expect(page.locator("[data-term-prompt]")).toHaveText(
      "visitor@petrichor:~/writing$"
    );
    await run(page, "ls");
    await expect(log(page)).toContainText(".md");
    await run(page, "pwd");
    await expect(log(page)).toContainText("/home/visitor/writing");
    await run(page, "cd ..");
    await expect(page.locator("[data-term-prompt]")).toHaveText(
      "visitor@petrichor:~$"
    );
    await run(page, "cat now");
    await expect(page).toHaveURL(/\/now$/);
  });

  test("completes with Tab and lists the choices on a second Tab", async ({
    page,
  }) => {
    await openTerminal(page);
    await expect(input(page)).toBeFocused();
    await input(page).fill("cat pa");
    await input(page).press("Tab");
    await expect(input(page)).toHaveValue("cat pages/");
    await input(page).fill("he");
    await input(page).press("Tab");
    await input(page).press("Tab");
    await expect(log(page)).toContainText("head  help");
  });

  test("Tab from an empty prompt moves focus on instead of trapping it", async ({
    page,
  }) => {
    await openTerminal(page);
    await expect(input(page)).toBeFocused();
    await input(page).press("Tab");
    await expect(input(page)).not.toBeFocused();
  });

  test("walks history, clears with Ctrl+L and cancels a line with Ctrl+C", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "whoami");
    await run(page, "pwd");
    await input(page).press("ArrowUp");
    await expect(input(page)).toHaveValue("pwd");
    await input(page).press("ArrowUp");
    await expect(input(page)).toHaveValue("whoami");
    await input(page).fill("half a command");
    await input(page).press("Control+c");
    await expect(input(page)).toHaveValue("");
    await expect(log(page)).toContainText("half a command^C");
    await input(page).press("Control+l");
    await expect(log(page).locator("p")).toHaveCount(0);
  });

  test("suggests the closest command", async ({ page }) => {
    await openTerminal(page);
    await run(page, "hlep");
    await expect(log(page)).toContainText("Did you mean 'help'?");
  });

  test("rain stops on a key press and says so", async ({ page }) => {
    await openTerminal(page);
    await run(page, "rain");
    await expect(page.locator(".term-anim")).toHaveCount(1);
    await expect(page.locator(".term-anim")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    await input(page).press("x");
    await expect(page.locator(".term-anim")).toHaveCount(0);
    await expect(log(page)).toContainText("The rain eases.");
  });

  test("Escape still closes the window", async ({ page }) => {
    await openTerminal(page);
    await page
      .getByRole("region", { name: "Terminal", exact: true })
      .getByRole("button", { name: "Close Terminal" })
      .focus();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("region", { name: "Terminal", exact: true })
    ).toBeHidden();
  });

  test("has no accessibility violations while open", async ({ page }) => {
    await openTerminal(page);
    await run(page, "tree");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("rain prints one line instead of animating", async ({ page }) => {
    await openTerminal(page);
    await run(page, "rain");
    await expect(log(page)).toContainText("less motion");
    await expect(page.locator(".term-anim")).toHaveCount(0);
  });
});

test.describe("on a phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("does not focus the prompt, so the keyboard stays down", async ({
    page,
  }) => {
    await openTerminal(page);
    await expect(log(page)).toContainText("Petrichor");
    await expect(input(page)).not.toBeFocused();
  });

  test("runs a command from a tap button, at a touch-sized target", async ({
    page,
  }) => {
    await openTerminal(page);
    const buttons = page
      .getByRole("group", { name: "Quick commands" })
      .getByRole("button");
    await expect(buttons).toHaveCount(6);
    for (const box of await buttons.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().height)
    )) {
      expect(box).toBeGreaterThanOrEqual(44);
    }
    await buttons.filter({ hasText: /^ls$/ }).click();
    await expect(log(page)).toContainText("visitor@petrichor:~$ ls");
    await expect(log(page)).toContainText("writing/");
    await expect(input(page)).not.toBeFocused();
  });

  test("never scrolls sideways and has no violations", async ({ page }) => {
    await openTerminal(page);
    await page
      .getByRole("group", { name: "Quick commands" })
      .getByRole("button", { name: "neofetch" })
      .click();
    await page
      .getByRole("group", { name: "Quick commands" })
      .getByRole("button", { name: "help" })
      .click();
    const widths = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    expect(widths[0]).toBeLessThanOrEqual(widths[1]);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
