import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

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

  test("hands the keyboard back to the prompt after a quick button", async ({
    page,
  }) => {
    await openTerminal(page);
    const tap = (name: string) =>
      page
        .getByRole("group", { name: "Quick commands" })
        .getByRole("button", { name, exact: true });
    for (const name of ["neofetch", "rain", "clear"]) {
      await tap(name).click();
      await expect(input(page)).toBeFocused();
    }
    await page.keyboard.type("echo typed after a button");
    await expect(input(page)).toHaveValue("echo typed after a button");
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

const prompt = (page: Page) => page.locator("[data-term-prompt]");
const lastLine = (page: Page) => log(page).locator("p").last();

async function fresh(page: Page, command: string) {
  await run(page, "clear");
  await run(page, command);
}

test.describe("as a shell", () => {
  test("goes into every folder that ls shows, with and without a slash", async ({
    page,
  }) => {
    await openTerminal(page);
    await fresh(page, "ls /");
    for (const folder of ["writing/", "pages/", "programs/", "feeds/"]) {
      await expect(log(page)).toContainText(folder);
    }
    await fresh(page, "ls");
    await expect(log(page)).toContainText("writing/");
    for (const folder of ["writing", "pages", "programs", "feeds"]) {
      for (const typed of [folder, `${folder}/`]) {
        await run(page, `cd ${typed}`);
        await expect(prompt(page)).toHaveText(`visitor@petrichor:~/${folder}$`);
        await fresh(page, "ls");
        await expect(log(page).locator("p")).not.toHaveCount(1);
        await fresh(page, "pwd");
        await expect(lastLine(page)).toHaveText(`/home/visitor/${folder}`);
        await run(page, "cd ..");
        await expect(prompt(page)).toHaveText("visitor@petrichor:~$");
      }
    }
    await run(page, "cd ~/feeds");
    await expect(prompt(page)).toHaveText("visitor@petrichor:~/feeds$");
    await run(page, "cd -");
    await expect(prompt(page)).toHaveText("visitor@petrichor:~$");
    await run(page, "cd writing");
    await run(page, "cd");
    await expect(prompt(page)).toHaveText("visitor@petrichor:~$");
  });

  test("searches the text of the posts with grep -i", async ({ page }) => {
    await openTerminal(page);
    await fresh(page, "grep -ir BRITONS writing");
    await expect(log(page)).toContainText("writing/age-of-empires-ii.md:");
    await fresh(page, "grep -ic britons writing/age-of-empires-ii.md");
    await expect(lastLine(page)).not.toHaveText("0");
  });

  test("reads a post's text and pipes it on", async ({ page }) => {
    await openTerminal(page);
    await fresh(page, "ls writing | wc -l");
    await expect(lastLine(page)).toHaveText(/^\s*\d+\s*$/);
    await fresh(page, "cat writing/hello-world.md | head -n 3");
    await expect(log(page).locator("p")).toHaveCount(4);
    await expect(log(page)).toContainText("Hello");
  });

  test("writes to ~/notes and reads it back, and refuses elsewhere", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "echo remember the milk > ~/notes/todo.txt");
    await fresh(page, "cat ~/notes/todo.txt");
    await expect(lastLine(page)).toHaveText("remember the milk");
    await run(page, "echo and eggs >> ~/notes/todo.txt");
    await fresh(page, "wc -l ~/notes/todo.txt");
    await expect(lastLine(page)).toContainText("2");
    await run(page, "mkdir ~/notes/box");
    await run(page, "touch ~/notes/box/empty");
    await fresh(page, "ls ~/notes/box");
    await expect(lastLine(page)).toContainText("empty");
    await run(page, "rm ~/notes/box/empty");
    await fresh(page, "ls ~/notes/box");
    await expect(log(page)).not.toContainText("empty");
    await fresh(page, "touch ~/writing/new.md");
    await expect(log(page)).toContainText("Permission denied");
    await fresh(page, "mkdir /pages/new");
    await expect(log(page)).toContainText("Permission denied");
  });

  test("keeps variables, quotes, && and || and !! working", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "NAME=world");
    await fresh(page, "echo \"hello $NAME\" and '$NAME'");
    await expect(lastLine(page)).toHaveText("hello world and $NAME");
    await fresh(page, "cd nowhere && echo SHOULD-NOT-SHOW");
    await expect(log(page)).toContainText("no such file or directory");
    await expect(log(page).locator("p")).toHaveCount(2);
    await fresh(page, "cd nowhere || echo recovered");
    await expect(lastLine(page)).toHaveText("recovered");
    await fresh(page, "echo $? and $HOME");
    await expect(lastLine(page)).toHaveText("0 and /home/visitor");
    await run(page, "echo again");
    await run(page, "!!");
    await expect(log(page).locator("p", { hasText: /^again$/ })).toHaveCount(2);
    await run(page, "!zzz");
    await expect(log(page)).toContainText("event not found");
  });

  test("completes a path, a variable and shows the history", async ({
    page,
  }) => {
    await openTerminal(page);
    await input(page).fill("cat writing/hello-w");
    await input(page).press("Tab");
    await expect(input(page)).toHaveValue("cat writing/hello-world.md");
    await input(page).fill("echo $HOM");
    await input(page).press("Tab");
    await expect(input(page)).toHaveValue("echo $HOME");
    await input(page).fill("cd ~/pro");
    await input(page).press("Tab");
    await expect(input(page)).toHaveValue("cd ~/programs/");
    await input(page).fill("");
    await run(page, "whoami");
    await run(page, "pwd");
    await fresh(page, "history");
    await expect(log(page)).toContainText("whoami");
    await expect(log(page)).toContainText("pwd");
  });

  test("exit says logout and closes the window", async ({ page }) => {
    await openTerminal(page);
    await run(page, "exit");
    await expect(
      page.getByRole("region", { name: "Terminal", exact: true })
    ).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => globalThis.document.activeElement?.tagName)
      )
      .not.toBe("BODY");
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
    await buttons.filter({ hasText: /^neofetch$/ }).click();
    await buttons.filter({ hasText: /^clear$/ }).click();
    await expect(input(page)).not.toBeFocused();
  });

  test("wrapped help lines hang under the description column", async ({
    page,
  }) => {
    await openTerminal(page);
    await run(page, "help");
    await expect(log(page)).toContainText("Tab completes");
    const rows = await log(page)
      .locator("p.t-hang")
      .evaluateAll((items) =>
        items.map((item) => {
          const row = item as HTMLElement;
          const range = document.createRange();
          range.selectNodeContents(row);
          const lefts = new Map<number, number>();
          for (const rect of range.getClientRects()) {
            const top = Math.round(rect.top);
            lefts.set(top, Math.min(lefts.get(top) ?? rect.left, rect.left));
          }
          const [, ...wrapped] = [...lefts.entries()]
            .sort((one, two) => one[0] - two[0])
            .map((entry) => entry[1]);
          return {
            wrapped,
            hung:
              row.getBoundingClientRect().left +
              Number.parseFloat(getComputedStyle(row).paddingLeft),
          };
        })
      );
    expect(rows.length).toBeGreaterThan(10);
    const wrapped = rows.filter((row) => row.wrapped.length > 0);
    expect(wrapped.length).toBeGreaterThan(0);
    for (const row of wrapped) {
      for (const left of row.wrapped) {
        expect(left).toBeGreaterThanOrEqual(row.hung - 1);
      }
    }
  });

  test("works as a shell through the tap buttons and a typed command", async ({
    page,
  }) => {
    await openTerminal(page);
    const tap = (name: string) =>
      page
        .getByRole("group", { name: "Quick commands" })
        .getByRole("button", { name, exact: true });
    await tap("clear").click();
    await tap("ls").click();
    await expect(log(page)).toContainText("feeds/");
    await run(page, "cd writing");
    await expect(prompt(page)).toHaveText("visitor@petrichor:~/writing$");
    await tap("ls").click();
    await expect(log(page)).toContainText(".md");
    await run(page, "cat hello-world.md | head -n 2");
    await expect(log(page)).toContainText("Hello");
    await tap("whoami").click();
    await expect(log(page)).toContainText("Timothy Brits");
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
