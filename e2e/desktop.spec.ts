import { readdirSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const HOME_WINDOWS = [
  { id: "window-welcome", title: "About me", icon: "Hello" },
  { id: "window-projects", title: "Projects", icon: "Projects" },
  { id: "window-personal", title: "Personal", icon: "Personal" },
  { id: "window-malak", title: "Malak", icon: "Malak" },
] as const;

/** The panel is 44px tall; the rest leaves room for its top edge and the focus ring. */
const PANEL_CLEARANCE = 56;

async function gotoReady(page: Page, path: string) {
  await page.goto(path);
  const expectedView = path.includes("view=plain") ? "plain" : "desktop";
  await expect(page.locator("html")).toHaveAttribute("data-view", expectedView);
  await expect(page.locator("html")).toHaveAttribute(
    "data-desktop-ready",
    "true"
  );
  await page.evaluate(() => globalThis.document.fonts.ready);
}

function shell(page: Page) {
  const panel = page.locator("footer.os-panel");
  return {
    panel,
    menuButton: panel.getByRole("button", { name: "Menu", exact: true }),
    windowList: panel.getByRole("group", { name: "Open windows" }),
    menu: page.locator("#os-menu"),
    icons: page.getByRole("navigation", { name: "Desktop", exact: true }),
  };
}

function windowByTitle(page: Page, title: string) {
  return page.getByRole("region", { name: title, exact: true });
}

test("About me links to Work, Writing and Projects in desktop and plain view", async ({
  page,
}) => {
  for (const view of ["desktop", "plain"]) {
    await gotoReady(page, `/?view=${view}`);
    const links = page.getByRole("navigation", { name: "Start here" });
    await expect(links).toBeVisible();
    await expect(links.getByRole("link", { name: "Work" })).toHaveAttribute(
      "href",
      "/work"
    );
    await expect(links.getByRole("link", { name: "Writing" })).toHaveAttribute(
      "href",
      "/blog"
    );
    await expect(links.getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "#window-projects"
    );
  }
});

test("the Projects link opens and focuses a closed Projects window from the keyboard", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("button", { name: "Close Projects", exact: true })
    .click();
  await expect(page.locator("#window-projects")).toBeHidden();
  const link = page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Projects" });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#window-projects")).toBeVisible();
  await expect(page.locator("#window-projects")).toBeFocused();
  await page
    .getByRole("button", { name: "Close Projects", exact: true })
    .click();
  await expect(link).toBeFocused();
});

test("the Projects link restores a minimised Projects window", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("button", { name: "Minimise Projects", exact: true })
    .click();
  await expect(page.locator("#window-projects")).toBeHidden();
  await page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page.locator("#window-projects")).toBeVisible();
  await expect(page.locator("#window-projects")).toBeFocused();
});

test("the Projects link shows Projects even when About me is maximised", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("button", { name: "Maximise About me", exact: true })
    .click();
  await expect(page.locator("#window-welcome")).toHaveClass(/is-maximised/);
  await page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page.locator("#window-welcome")).not.toHaveClass(/is-maximised/);
  await expect(
    page.getByRole("button", { name: "Maximise About me", exact: true })
  ).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#window-projects")).toBeFocused();
  const covered = await page.locator("#window-projects").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const top = document.elementFromPoint(
      box.left + box.width / 2,
      Math.min(box.top + 40, globalThis.innerHeight - 80)
    );
    return !el.contains(top);
  });
  expect(covered).toBe(false);
});

test("the Projects link works in plain view", async ({ page }) => {
  await gotoReady(page, "/?view=plain");
  await page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Projects" })
    .click();
  await expect(page.locator("#window-projects")).toBeVisible();
  await expect(page.locator("#window-projects")).toBeInViewport();
});

test("a soft navigation keeps the desktop view at the moment of the swap", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page.evaluate(() => {
    const seen: string[] = [];
    (globalThis as { __swapViews?: string[] }).__swapViews = seen;
    document.addEventListener("astro:after-swap", () => {
      seen.push(document.documentElement.dataset.view ?? "none");
    });
  });
  await page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Writing" })
    .click();
  await expect(page).toHaveURL(/\/blog/);
  const seen = await page.evaluate(
    () => (globalThis as { __swapViews?: string[] }).__swapViews
  );
  expect(seen).toEqual(["desktop"]);
});

test("the Work link navigates to the CV from the keyboard", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("navigation", { name: "Start here" })
    .getByRole("link", { name: "Work" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/work/);
});

test("the About me links are hidden in print", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("navigation", { name: "Start here" })
  ).toBeHidden();
});

test("keyboard users can close and reopen a window and focus returns to the opener", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { icons, windowList } = shell(page);
  const about = page.locator("#window-welcome");
  const aboutButton = windowList.getByRole("button", {
    name: "About me",
    exact: true,
  });
  const helloIcon = icons.getByRole("link", { name: "Hello", exact: true });

  await expect(aboutButton).toHaveAttribute("aria-pressed", "true");
  await about.focus();
  await expect(about).toHaveClass(/is-active/);
  await about.press("Escape");
  await expect(about).toBeHidden();
  await expect(aboutButton).toHaveCount(0);
  await expect(helloIcon).toBeFocused();

  await helloIcon.press("Enter");
  await expect(page).toHaveURL(/\/(\?view=desktop)?$/);
  await expect(about).toBeVisible();
  await expect(about).toBeFocused();
  await expect(aboutButton).toHaveAttribute("aria-pressed", "true");

  const projects = page.locator("#window-projects");
  await icons.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(projects).toBeFocused();
  await projects
    .getByRole("button", { name: "Close Projects", exact: true })
    .press("Escape");
  await expect(projects).toBeHidden();
  await expect(
    icons.getByRole("link", { name: "Projects", exact: true })
  ).toBeFocused();

  await icons.getByRole("link", { name: "Personal", exact: true }).click();
  await page
    .getByRole("button", { name: "Close Personal", exact: true })
    .click();
  await expect(page.locator("#window-personal")).toBeHidden();
  await expect(
    icons.getByRole("link", { name: "Personal", exact: true })
  ).toBeFocused();
});

test("Escape inside window content leaves the window open", async ({
  page,
}) => {
  await gotoReady(page, "/blog");
  const reader = page.locator("#window-reader");
  const search = reader.getByRole("combobox", { name: "Search" });
  await search.fill("empires");
  await search.press("Escape");
  await expect(reader).toBeVisible();
  const firstPost = reader.locator("ul a").first();
  await firstPost.focus();
  await firstPost.press("Escape");
  await expect(reader).toBeVisible();
});

test("closing a reader window empties the window list and falls back to the first icon", async ({
  page,
}) => {
  await gotoReady(page, "/now");
  const { windowList, icons } = shell(page);
  const reader = page.locator("#window-reader");
  await expect(
    windowList.getByRole("button", { name: "Now", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Close Now", exact: true }).click();
  await expect(reader).toBeHidden();
  await expect(windowList.getByRole("button")).toHaveCount(0);
  await expect(
    icons.getByRole("link", { name: "Hello", exact: true })
  ).toBeFocused();
});

test("desktop puts About me on top above Projects and Personal, keeps icons clear and the footer above the panel", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await expect(page.getByRole("main")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (ids) => {
          const { document, innerWidth } = globalThis;
          const workspace = document
            .querySelector(".desktop-workspace")!
            .getBoundingClientRect();
          const icons = document
            .querySelector(".desktop-icons")!
            .getBoundingClientRect();
          const windows = ids.map((id) =>
            document.querySelector(`#${id}`)!.getBoundingClientRect()
          );
          const controls = [
            ...document.querySelectorAll(
              "[data-window]:not(.is-program) [data-close]"
            ),
          ].map((item) => item.getBoundingClientRect());
          return {
            noHorizontalOverflow:
              document.documentElement.scrollWidth <= innerWidth,
            iconsLeftOfWorkspace: icons.right <= workspace.left,
            windowsInsideWorkspace: windows.every(
              (item) =>
                item.left >= workspace.left && item.right <= workspace.right
            ),
            aboutOnTop: windows
              .slice(1)
              .every((item) => item.top >= windows[0].bottom + 8),
            projectsBesidePersonal:
              windows[1].right <= windows[2].left &&
              Math.abs(windows[1].top - windows[2].top) <= 1,
            targetsAtLeast28px: controls.every(
              (item) => item.width >= 28 && item.height >= 28
            ),
          };
        },
        HOME_WINDOWS.map((item) => item.id)
      )
    )
    .toEqual({
      noHorizontalOverflow: true,
      iconsLeftOfWorkspace: true,
      windowsInsideWorkspace: true,
      aboutOnTop: true,
      projectsBesidePersonal: true,
      targetsAtLeast28px: true,
    });

  await page.evaluate(() =>
    globalThis.scrollTo(0, globalThis.document.body.scrollHeight)
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document } = globalThis;
        const panel = document
          .querySelector("footer.os-panel")!
          .getBoundingClientRect();
        const footer = document
          .querySelector(".desktop-workspace")!
          .getBoundingClientRect();
        const windows = [
          ...document.querySelectorAll("[data-window]:not(.is-program)"),
        ].map((item) => item.getBoundingClientRect());
        return (
          panel.height > 0 &&
          footer.bottom <= panel.top &&
          windows.every((item) => item.bottom <= footer.bottom)
        );
      })
    )
    .toBe(true);
});

test("opening a window brings its title bar clear of the panel", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { icons } = shell(page);
  await icons.getByRole("link", { name: "Personal", exact: true }).click();
  await expect(windowByTitle(page, "Personal")).toHaveClass(/is-active/);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, innerHeight } = globalThis;
        const active = document.querySelectorAll("[data-window].is-active");
        const personal = document.querySelector("#window-personal")!;
        const bar = personal
          .querySelector(".window-bar")!
          .getBoundingClientRect();
        const panel = document
          .querySelector("footer.os-panel")!
          .getBoundingClientRect();
        return (
          active.length === 1 &&
          active[0] === personal &&
          bar.top >= 0 &&
          bar.bottom <= Math.min(innerHeight, panel.top)
        );
      })
    )
    .toBe(true);
});

test("keyboard focus on the last link of a window is not hidden behind the panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await gotoReady(page, "/?view=desktop");
  const lastLink = page
    .locator("#window-personal a, #window-projects a")
    .last();
  await lastLink.focus();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document } = globalThis;
        const focused = document.activeElement!.getBoundingClientRect();
        const panel = document
          .querySelector("footer.os-panel")!
          .getBoundingClientRect();
        return focused.bottom <= panel.top;
      })
    )
    .toBe(true);
});

test("skip link focuses the main landmark", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to main content" })
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("intermediate desktop width keeps windows inside the workspace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoReady(page, "/?view=desktop");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, innerWidth } = globalThis;
        const workspace = document
          .querySelector(".desktop-workspace")!
          .getBoundingClientRect();
        const footer = document
          .querySelector(".desktop-workspace")!
          .getBoundingClientRect();
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          [
            ...document.querySelectorAll("[data-window]:not(.is-program)"),
          ].every((item) => {
            const bounds = item.getBoundingClientRect();
            return (
              bounds.left >= workspace.left &&
              bounds.right <= innerWidth &&
              bounds.bottom + 8 <= footer.bottom
            );
          })
        );
      })
    )
    .toBe(true);
});

test("the panel lists open windows, the plain-view link and a clock", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { panel, menuButton, windowList } = shell(page);
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(menuButton).toHaveAttribute("aria-controls", "os-menu");
  for (const { title } of HOME_WINDOWS) {
    await expect(
      windowList.getByRole("button", { name: title, exact: true })
    ).toBeVisible();
  }
  await expect(
    windowList.getByRole("button", { name: "About me", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    windowList.getByRole("button", { name: "Projects", exact: true })
  ).toHaveAttribute("aria-pressed", "false");
  await expect(panel.locator('[data-view-toggle="desktop"]')).toBeVisible();
  await expect(panel.locator("[data-clock]")).not.toBeEmpty();
});

test("the window list switches the active window", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  const { windowList } = shell(page);
  const projectsButton = windowList.getByRole("button", {
    name: "Projects",
    exact: true,
  });
  await projectsButton.click();
  await expect(page.locator("#window-projects")).toBeFocused();
  await expect(page.locator("#window-projects")).toHaveClass(/is-active/);
  await expect(projectsButton).toHaveAttribute("aria-pressed", "true");
  await expect(
    windowList.getByRole("button", { name: "About me", exact: true })
  ).toHaveAttribute("aria-pressed", "false");
});

test("a window can be minimised and restored from the window list", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { windowList } = shell(page);
  const projects = page.locator("#window-projects");
  const listButton = windowList.getByRole("button", {
    name: "Projects",
    exact: true,
  });

  await page
    .getByRole("button", { name: "Minimise Projects", exact: true })
    .click();
  await expect(projects).toBeHidden();
  await expect(listButton).toBeVisible();
  await expect(listButton).toHaveAttribute("aria-pressed", "false");
  await expect(listButton).toBeFocused();

  await listButton.click();
  await expect(projects).toBeVisible();
  await expect(projects).toBeFocused();
  await expect(listButton).toHaveAttribute("aria-pressed", "true");

  await listButton.click();
  await expect(projects).toBeHidden();
  await expect(listButton).toBeVisible();
});

test("a window can be maximised and restored, and closing resets it", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const about = page.locator("#window-welcome");
  const maximise = page.getByRole("button", {
    name: "Maximise About me",
    exact: true,
  });
  await expect(maximise).toHaveAttribute("aria-pressed", "false");
  await maximise.click();
  await expect(about).toHaveClass(/is-maximised/);
  await expect(maximise).toHaveAttribute("aria-pressed", "true");
  await maximise.click();
  await expect(about).not.toHaveClass(/is-maximised/);
  await expect(maximise).toHaveAttribute("aria-pressed", "false");

  await maximise.click();
  await page
    .getByRole("button", { name: "Close About me", exact: true })
    .click();
  await expect(about).not.toHaveClass(/is-maximised/);
  await expect(about.locator("[data-maximise]")).toHaveAttribute(
    "aria-pressed",
    "false"
  );
});

test("the Menu opens, filters, moves with the arrow keys and closes with Escape", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton } = shell(page);
  const search = menu.getByRole("searchbox", {
    name: "Search apps and pages",
  });
  const visibleItems = menu.locator("li[data-app-item]:not([hidden])");
  await expect(menu).toBeHidden();

  await menuButton.click();
  await expect(menu).toBeVisible();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(search).toBeFocused();
  const total = await visibleItems.count();
  expect(total).toBeGreaterThanOrEqual(8);

  await search.fill("colophon");
  await expect(visibleItems).toHaveCount(1);
  await expect(visibleItems.first()).toContainText("Colophon");
  await search.fill("zzzz");
  await expect(visibleItems).toHaveCount(0);
  await expect(menu.getByText("Nothing matches that search.")).toBeVisible();
  await search.fill("");
  await expect(visibleItems).toHaveCount(total);

  await search.press("ArrowDown");
  await expect(menu.getByRole("link", { name: /^Hello/ })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("link", { name: /^Projects/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("link", { name: /^Hello/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(
    menu.locator("[data-app-item]:not([hidden]) .menu-app").last()
  ).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(menuButton).toBeFocused();
});

test("Escape closes the Menu from the search box and Menu toggles shut", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await expect(menu.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(menuButton).toBeFocused();

  await menuButton.click();
  await expect(menu).toBeVisible();
  await menuButton.click();
  await expect(menu).toBeHidden();
});

test("clicking outside the Menu closes it", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await expect(menu).toBeVisible();
  await page.locator("#window-welcome .window-content").click();
  await expect(menu).toBeHidden();
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
});

test("Menu categories filter the app list", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  const categories = menu.getByRole("group", { name: "Categories" });
  const all = categories.getByRole("button", {
    name: "All applications",
    exact: true,
  });
  const names = menu.locator("[data-app-item]:not([hidden]) .menu-app-name");
  await expect(all).toHaveAttribute("aria-pressed", "true");

  const writing = categories.getByRole("button", {
    name: "Writing",
    exact: true,
  });
  await writing.click();
  await expect(writing).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
  await expect(names).toHaveText(["Writing"]);

  const pages = categories.getByRole("button", { name: "Pages", exact: true });
  await pages.click();
  await expect(pages).toHaveAttribute("aria-pressed", "true");
  await expect(writing).toHaveAttribute("aria-pressed", "false");
  await expect(names).toHaveText([
    "Hello",
    "Projects",
    "Personal",
    "Malak",
    "Now",
    "Work",
    "Uses",
  ]);

  const feeds = categories.getByRole("button", { name: "Feeds", exact: true });
  await feeds.click();
  await expect(feeds).toHaveAttribute("aria-pressed", "true");
  await expect(names).toHaveText(["RSS", "Atom", "JSON feed"]);
  await expect(
    categories.getByRole("button").filter({ hasText: /^(Feeds|System)$/ })
  ).toHaveText(["Feeds", "System"]);

  await menu.getByRole("searchbox").fill("uses");
  await expect(names).toHaveCount(0);
  await pages.click();
  await expect(names).toHaveText(["Uses"]);

  await all.click();
  await menu.getByRole("searchbox").fill("");
  await expect(names).toHaveCount(19);
});

test("an app in the Menu opens its window in place and closes the Menu", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton, windowList } = shell(page);
  const projects = page.locator("#window-projects");
  await page
    .getByRole("button", { name: "Close Projects", exact: true })
    .click();
  await expect(projects).toBeHidden();

  await menuButton.click();
  await menu.getByRole("link", { name: /^Projects/ }).click();
  await expect(page).toHaveURL(/\/(\?view=desktop)?$/);
  await expect(menu).toBeHidden();
  await expect(projects).toBeVisible();
  await expect(projects).toBeFocused();
  await expect(
    windowList.getByRole("button", { name: "Projects", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
});

test("an app in the Menu navigates to its page from another route", async ({
  page,
}) => {
  await gotoReady(page, "/now");
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await menu.getByRole("link", { name: /^Colophon/ }).click();
  await expect(page).toHaveURL(/\/colophon$/);
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  await expect(windowByTitle(page, "Colophon")).toBeVisible();
});

test("Close all windows in the Menu closes every window and returns focus to Menu", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton, windowList } = shell(page);
  await menuButton.click();
  await menu
    .getByRole("button", { name: "Close all windows", exact: true })
    .click();
  await expect(menu).toBeHidden();
  for (const { id } of HOME_WINDOWS) {
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
  await expect(windowList.getByRole("button")).toHaveCount(0);
  await expect(menuButton).toBeFocused();
});

test("Plain view in the Menu switches to the plain view", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await menu.getByRole("button", { name: "Plain view", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-view", "plain");
  await expect(page).toHaveURL(/view=plain/);
});

test("plain view persists through navigation, stacks sections without chrome and restores closed content", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("button", { name: "Close About me", exact: true })
    .click();
  await shell(page).panel.locator('[data-view-toggle="desktop"]').click();
  await expect(page.locator("html")).toHaveAttribute("data-view", "plain");
  await expect(
    page.getByRole("heading", { name: "Timothy Brits", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Open source", exact: true })
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, getComputedStyle } = globalThis;
        const visible = (selector: string) =>
          getComputedStyle(document.querySelector(selector)!).display !==
          "none";
        const panels = [
          ...document.querySelectorAll("[data-window]:not(.is-program)"),
        ];
        const rects = panels.map((item) => item.getBoundingClientRect());
        return (
          visible(".plain-nav") &&
          !visible(".desktop-icons") &&
          !visible(".window-bar") &&
          !visible("footer.os-panel") &&
          !visible("#os-menu") &&
          panels.every(
            (item) => getComputedStyle(item).position === "static"
          ) &&
          rects.every(
            (item, index) => index === 0 || item.top >= rects[index - 1].bottom
          )
        );
      })
    )
    .toBe(true);
  await page
    .getByRole("navigation", { name: "Main", exact: true })
    .getByRole("link", { name: "Writing", exact: true })
    .click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator("html")).toHaveAttribute("data-view", "plain");
  await page.getByRole("link", { name: "Back to desktop" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
});

test("a stored plain preference applies on the next visit and ?view=desktop overrides it", async ({
  page,
}) => {
  await gotoReady(page, "/?view=plain");
  await page.goto("/now");
  await expect(page.locator("html")).toHaveAttribute("data-view", "plain");
  await gotoReady(page, "/now?view=desktop");
  await expect(shell(page).panel).toBeVisible();
  expect(
    await page.evaluate(() =>
      globalThis.localStorage.getItem("timothybrits-view")
    )
  ).toBe("desktop");
});

test("a blog post with a code block does not overflow a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await gotoReady(page, "/blog/remark-smartypants?view=desktop");
  await expect(page.locator("article pre").first()).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <= globalThis.innerWidth
    )
  ).toBe(true);
});

test("phone windows stack without overflow and keep 44px touch targets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page, "/?view=desktop");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, innerWidth, getComputedStyle } = globalThis;
        const panels = [
          ...document.querySelectorAll("[data-window]:not(.is-program)"),
        ].map((item) => item.getBoundingClientRect());
        const closes = [
          ...document.querySelectorAll(
            "[data-window]:not(.is-program) [data-close]"
          ),
        ].map((item) => item.getBoundingClientRect());
        const hidden = (selector: string) =>
          [...document.querySelectorAll(selector)].every(
            (item) => getComputedStyle(item).display === "none"
          );
        const menuToggle = document
          .querySelector("[data-menu-toggle]")!
          .getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          stacked: panels.every(
            (item, index) =>
              index === 0 || item.top >= panels[index - 1].bottom + 8
          ),
          touch: getComputedStyle(document.querySelector(".window-bar")!)
            .touchAction,
          closeTarget: Math.min(
            ...closes.map((r) => Math.min(r.width, r.height))
          ),
          noMinimiseOrMaximise: hidden("[data-minimise], [data-maximise]"),
          noWindowList: hidden("[data-window-list]"),
          menuTarget: menuToggle.height >= 44,
        };
      })
    )
    .toEqual({
      overflow: false,
      stacked: true,
      touch: "auto",
      closeTarget: 44,
      noMinimiseOrMaximise: true,
      noWindowList: true,
      menuTarget: true,
    });
});

test("phone desktop icons form a compact grid without the feeds", async ({
  page,
}) => {
  for (const [width, columns] of [
    [320, 5],
    [360, 5],
    [390, 5],
    [480, 7],
  ] as const) {
    await page.setViewportSize({ width, height: 700 });
    await gotoReady(page, "/?view=desktop");
    const boxes = await shell(page)
      .icons.locator(".desktop-icon")
      .evaluateAll((icons) =>
        icons
          .filter((icon) => icon.getClientRects().length > 0)
          .map((icon) => {
            const box = icon.getBoundingClientRect();
            return {
              left: Math.round(box.left),
              top: Math.round(box.top),
              height: box.height,
              clipped:
                icon.querySelector("span")!.scrollWidth > icon.clientWidth,
            };
          })
      );
    expect(boxes).toHaveLength(14);
    expect(new Set(boxes.map((box) => box.left)).size).toBe(columns);
    expect(boxes.some((box) => box.clipped)).toBe(false);
    const grid = await shell(page).icons.boundingBox();
    expect(grid!.height).toBeLessThan(200);
    const tops = [...new Set(boxes.map((box) => box.top))];
    expect(tops).toHaveLength(columns === 7 ? 2 : 3);
    const lastRow = boxes.filter((box) => box.top === Math.max(...tops));
    expect(lastRow).toHaveLength(columns === 7 ? 7 : 4);
    await expect(
      shell(page).icons.getByRole("link", { name: "RSS", exact: true })
    ).toBeHidden();
  }
});

test("on a phone the icon grid shows on the home page only, and never in landscape", async ({
  browser,
}) => {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await phone.newPage();
  await gotoReady(page, "/?view=desktop");
  await expect(shell(page).icons).toBeVisible();
  await gotoReady(page, "/now?view=desktop");
  await expect(shell(page).icons).toBeHidden();
  await expect(page.locator("#window-reader")).toBeVisible();
  const top = await page.locator("#window-reader").boundingBox();
  expect(top!.y).toBeLessThan(120);
  await page.setViewportSize({ width: 844, height: 390 });
  await gotoReady(page, "/?view=desktop");
  await expect(shell(page).icons).toBeHidden();
  await phone.close();
});

test("on a phone the Menu is a full-width sheet with 44px targets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page, "/?view=desktop");
  const { menu, menuButton, panel } = shell(page);
  await menuButton.click();
  await expect(menu).toBeVisible();
  const measured = await page.evaluate(() => {
    const { document, innerWidth } = globalThis;
    const sheet = document.querySelector("#os-menu")!.getBoundingClientRect();
    const panelBox = document
      .querySelector("footer.os-panel")!
      .getBoundingClientRect();
    const small = (selector: string) =>
      [...document.querySelectorAll(selector)]
        .filter((item) => item.getClientRects().length > 0)
        .map((item) => item.getBoundingClientRect())
        .filter((item) => item.height < 44 || item.width < 44).length;
    return {
      fullWidth: sheet.left === 0 && sheet.right === innerWidth,
      abovePanel: sheet.bottom <= panelBox.top,
      smallTargets:
        small(".menu-place") + small(".menu-category") + small(".menu-app"),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(measured).toEqual({
    fullWidth: true,
    abovePanel: true,
    smallTargets: 0,
    overflow: false,
  });
  await expect(panel).toBeVisible();
});

test("blog post reader window aligns rail beside article on desktop and stacks on phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await gotoReady(page, "/blog/local-elections-4-november");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, innerWidth } = globalThis;
        const reader = document
          .querySelector("#window-reader")!
          .getBoundingClientRect();
        const rail = document
          .querySelector(".post-rail")!
          .getBoundingClientRect();
        const body = document
          .querySelector(".post-body")!
          .getBoundingClientRect();
        const footer = document
          .querySelector(".desktop-workspace")!
          .getBoundingClientRect();
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          rail.left >= reader.left &&
          rail.right <= body.left &&
          body.right <= reader.right &&
          reader.bottom + 8 <= footer.bottom
        );
      })
    )
    .toBe(true);

  await page.setViewportSize({ width: 320, height: 700 });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, innerWidth } = globalThis;
        const rail = document
          .querySelector(".post-rail")!
          .getBoundingClientRect();
        const body = document
          .querySelector(".post-body")!
          .getBoundingClientRect();
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          rail.bottom <= body.top
        );
      })
    )
    .toBe(true);
});

test("a post reader window is titled with the post title", async ({ page }) => {
  await gotoReady(page, "/blog/local-elections-4-november");
  const heading = await page.getByRole("heading", { level: 1 }).textContent();
  await expect(
    page
      .locator("#window-reader")
      .getByRole("button", { name: `Close ${heading?.trim()}`, exact: true })
  ).toBeVisible();
});

test("print media exposes closed windows in static flow and hides interactive chrome", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await page
    .getByRole("button", { name: "Close About me", exact: true })
    .click();
  await expect(windowByTitle(page, "About me")).toBeHidden();

  await page.emulateMedia({ media: "print" });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { document, getComputedStyle } = globalThis;
        const panels = [
          ...document.querySelectorAll("[data-window]:not(.is-program)"),
        ];
        const noPrint = [...document.querySelectorAll(".no-print")];
        return (
          panels.every((item) => {
            const style = getComputedStyle(item);
            return style.display === "block" && style.position === "static";
          }) &&
          noPrint.every((item) => getComputedStyle(item).display === "none")
        );
      })
    )
    .toBe(true);
});

test("one light palette applies whatever the colour scheme preference, and print stays black on white", async ({
  page,
}) => {
  const surfaces = () =>
    page.evaluate(() => {
      const { document, getComputedStyle } = globalThis;
      const panel = document.querySelector("#window-welcome")!;
      return {
        scheme: getComputedStyle(document.documentElement).colorScheme,
        paper: getComputedStyle(panel).backgroundColor,
        ink: getComputedStyle(panel).color,
        taskbar: getComputedStyle(document.querySelector("footer.os-panel")!)
          .backgroundColor,
      };
    });
  const palette = {
    scheme: "light",
    paper: "rgb(246, 242, 234)",
    ink: "rgb(38, 35, 31)",
    taskbar: "rgb(42, 38, 34)",
  };

  await page.emulateMedia({ colorScheme: "light" });
  await gotoReady(page, "/?view=desktop");
  expect(await surfaces()).toEqual(palette);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(surfaces).toEqual(palette);

  await page.emulateMedia({ media: "print" });
  await expect.poll(surfaces).toMatchObject({
    paper: "rgb(255, 255, 255)",
    ink: "rgb(0, 0, 0)",
  });
});

test("reduced motion removes desktop transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoReady(page, "/?view=desktop");
  const { menuButton, panel } = shell(page);
  expect(
    await menuButton.evaluate(
      (item) => getComputedStyle(item).transitionProperty
    )
  ).toBe("none");
  expect(
    await panel
      .getByRole("link", { name: "Switch to plain view" })
      .evaluate((item) => getComputedStyle(item).transitionProperty)
  ).toBe("none");
});

test("plain phone navigation exposes every main page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page, "/?view=plain");
  const navigation = page.getByRole("navigation", {
    name: "Main",
    exact: true,
  });
  for (const name of ["Writing", "Work", "Now", "Uses", "Colophon"]) {
    await expect(
      navigation.getByRole("link", { name, exact: true })
    ).toBeVisible();
  }
  await expect(
    navigation.getByRole("link", { name: "Back to desktop", exact: true })
  ).toBeVisible();
});

test("desktop icons expose every main page and phones keep them reachable", async ({
  page,
}) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(size);
    await gotoReady(page, "/?view=desktop");
    const icons = shell(page).icons;
    for (const name of [
      "Hello",
      "Writing",
      "Projects",
      "Personal",
      "Malak",
      "Now",
      "Work",
      "Uses",
      "Colophon",
    ]) {
      await expect(
        icons.getByRole("link", { name, exact: true })
      ).toBeVisible();
    }
  }
});

test("no JavaScript leaves a usable conventional document", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-view", "plain");
  await expect(page.getByRole("main")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Timothy Brits", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Open source", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Main", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Desktop", exact: true })
  ).toBeHidden();
  await expect(page.locator("footer.os-panel")).toBeHidden();
  await expect(page.locator("#os-menu")).toBeHidden();
  await context.close();
});

const EMAIL_PAGES = ["/", "/work"];

for (const path of EMAIL_PAGES) {
  test(`the served HTML of ${path} never contains an email address`, async ({
    request,
  }) => {
    const response = await request.get(path);
    const html = await response.text();
    expect(html).not.toMatch(/mailto:/i);
    expect(html).not.toMatch(/icloud\.com/i);
    expect(html).not.toMatch(/contact@timothybrits/i);
    expect(html).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });

  test(`email links on ${path} become mailto links once JavaScript runs`, async ({
    page,
  }) => {
    await page.goto(path);
    const links = page.locator("a[data-email]");
    await expect(links.first()).toHaveAttribute(
      "href",
      "mailto:hello@timothybrits.co.za"
    );
    const hrefs = await links.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href"))
    );
    for (const href of hrefs) {
      expect(href).toBe("mailto:hello@timothybrits.co.za");
    }
  });
}

test("email links still resolve after a client-side navigation", async ({
  page,
}) => {
  await gotoReady(page, "/?view=plain");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Work" })
    .click();
  await expect(page).toHaveURL(/\/work$/);
  await expect(
    page.getByRole("link", { name: "hello@timothybrits.co.za" })
  ).toHaveAttribute("href", "mailto:hello@timothybrits.co.za");
  await expect(
    page.getByRole("button", { name: "Copy email address" })
  ).toBeVisible();
});

test("without JavaScript the work page spells out the address", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  const page = await context.newPage();
  await page.goto("/work");
  await expect(
    page.getByRole("link", {
      name: "hello at timothybrits dot co dot za",
    })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy email address" })
  ).toBeHidden();
  await context.close();
});

test("copy email button copies the address to the clipboard", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoReady(page, "/?view=desktop");
  const button = page.getByRole("button", { name: "Copy email address" });
  await expect(button).toBeVisible();
  await button.click();
  await expect(button).toHaveText("Copied!");
  expect(
    await page.evaluate(() => globalThis.navigator.clipboard.readText())
  ).toBe("hello@timothybrits.co.za");
});

/** Every post with a fenced block that names a language, so Shiki colours it. */
const HIGHLIGHTED_POSTS = readdirSync("src/content/blog")
  .filter((file) => file.endsWith(".md"))
  .filter((file) =>
    /^```[a-z]/m.test(readFileSync(`src/content/blog/${file}`, "utf8"))
  )
  .map((file) => `/blog/${file.replace(/\.md$/, "")}`);

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const width of [320, 1280]) {
  for (const path of [
    "/?view=desktop",
    "/?view=plain",
    "/blog",
    "/blog/local-elections-4-november",
    ...HIGHLIGHTED_POSTS,
    "/now",
    "/work",
    "/uses",
    "/colophon",
    "/projects/mapcairn",
    "/projects/geolint",
  ]) {
    test(`WCAG A/AA scan at ${width}px: ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoReady(page, path);
      await expect(page.getByRole("main")).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const { document, innerWidth } = globalThis;
            const main = document
              .querySelector("main")!
              .getBoundingClientRect();
            const footer = document
              .querySelector(".desktop-workspace")!
              .getBoundingClientRect();
            const windows = [
              ...document.querySelectorAll<HTMLElement>("[data-window]"),
            ].filter((item) => !item.hidden);
            return (
              document.documentElement.scrollWidth <= innerWidth &&
              main.width > 0 &&
              main.height > 0 &&
              windows.every(
                (item) => item.getBoundingClientRect().bottom <= footer.bottom
              )
            );
          })
        )
        .toBe(true);
      const results = await new AxeBuilder({ page })
        .withTags(AXE_TAGS)
        .analyze();
      expect(results.violations).toEqual([]);
      if (path.startsWith("/?view=")) {
        await page.screenshot({
          path: test.info().outputPath("layout.png"),
          fullPage: true,
        });
      }
    });
  }

  test(`WCAG A/AA scan at ${width}px with the Menu open`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoReady(page, "/?view=desktop");
    await shell(page).menuButton.click();
    await expect(shell(page).menu).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });
}

async function openProgram(page: Page, name: string) {
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await expect(menu).toBeHidden();
  await expect(windowByTitle(page, name)).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test("programs stay out of the home page until they are opened", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("programs")) {
      scripts.push(request.url());
    }
  });
  await gotoReady(page, "/?view=desktop");
  await page.waitForTimeout(500);
  expect(scripts).toEqual([]);
  await openProgram(page, "Terminal");
  await expect.poll(() => scripts.length).toBeGreaterThan(0);
});

test("the Terminal runs commands and takes focus", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await openProgram(page, "Terminal");
  const input = page.getByRole("textbox", { name: "Command" });
  await expect(input).toBeFocused();
  await input.fill("help");
  await input.press("Enter");
  await expect(
    page.getByRole("log", { name: "Terminal output" })
  ).toContainText("help");
  await input.fill("open files");
  await input.press("Enter");
  await expect(windowByTitle(page, "Files")).toBeVisible();
});

test("Files sorts the posts", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await openProgram(page, "Files");
  const files = windowByTitle(page, "Files");
  await expect(async () => {
    await files.getByRole("button", { name: "Name", exact: true }).click();
    await expect(
      files.getByRole("button", { name: "Name", exact: true })
    ).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass();
  const names = await files
    .locator("[data-files] li")
    .evaluateAll((rows) =>
      rows.map((row) => (row as HTMLElement).dataset.name ?? "")
    );
  expect(names).toEqual([...names].sort());
});

test("Music plays and stops", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await openProgram(page, "Music");
  const music = windowByTitle(page, "Music");
  await music.getByRole("button", { name: "Standby" }).click();
  await expect(music.getByRole("status")).toContainText("Now playing");
  await music.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(music.getByRole("status")).toContainText("Stopped");
});

test("closing a program opened from the Menu returns focus to its desktop icon", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  await openProgram(page, "Files");
  await windowByTitle(page, "Files")
    .getByRole("button", { name: "Close Files" })
    .click();
  await expect(
    shell(page).icons.getByRole("button", { name: "Files", exact: true })
  ).toBeFocused();
});

test("programs are hidden in plain view and on print", async ({ page }) => {
  await gotoReady(page, "/?view=plain");
  await expect(page.locator("#window-terminal")).toBeHidden();
  await gotoReady(page, "/?view=desktop");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#window-music")).toBeHidden();
});

test("sound is off until the visitor turns it on, and the choice persists", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __oscillators: number;
      AudioContext: new () => unknown;
    };
    w.__oscillators = 0;
    const Real = w.AudioContext;
    w.AudioContext = class extends (Real as new () => AudioContext) {
      createOscillator() {
        w.__oscillators += 1;
        return super.createOscillator();
      }
    } as unknown as new () => unknown;
  });
  const oscillators = () =>
    page.evaluate(
      () => (window as unknown as { __oscillators: number }).__oscillators
    );
  await gotoReady(page, "/?view=desktop");
  const toggle = shell(page).panel.getByRole("button", { name: "Sound" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(toggle).toHaveAttribute("title", "Sound is off");
  expect(
    await page.evaluate(() => localStorage.getItem("timothybrits-sound"))
  ).toBeNull();
  await shell(page).panel.getByRole("button", { name: /Menu/ }).click();
  await page.keyboard.press("Escape");
  expect(await oscillators()).toBe(0);

  const states = page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        document.addEventListener(
          "timothybrits:sound-state",
          (event) => resolve((event as CustomEvent).detail.enabled),
          { once: true }
        );
      })
  );
  await toggle.click();
  expect(await states).toBe(true);
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(toggle).toHaveAttribute("title", "Sound is on");
  await expect(page.locator("[data-desktop-status]")).toHaveText("Sound on");
  expect(
    await page.evaluate(() => localStorage.getItem("timothybrits-sound"))
  ).toBe("on");

  await page.reload();
  await expect(
    shell(page).panel.getByRole("button", { name: "Sound" })
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("link", { name: "Writing", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/blog/);
  await expect(
    shell(page).panel.getByRole("button", { name: "Sound" })
  ).toHaveAttribute("aria-pressed", "true");

  await shell(page).panel.getByRole("button", { name: "Sound" }).click();
  await expect(page.locator("[data-desktop-status]")).toHaveText("Sound off");
  await page.reload();
  await expect(
    shell(page).panel.getByRole("button", { name: "Sound" })
  ).toHaveAttribute("aria-pressed", "false");
  expect(
    await page.evaluate(() => localStorage.getItem("timothybrits-sound"))
  ).toBe("off");
});

test("a blocked storage falls back to sound off", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
  });
  await gotoReady(page, "/?view=desktop");
  await expect(
    shell(page).panel.getByRole("button", { name: "Sound" })
  ).toHaveAttribute("aria-pressed", "false");
});

test("the feeds are desktop icons, not free-standing text", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { icons } = shell(page);
  for (const [name, href] of [
    ["RSS", "/rss.xml"],
    ["Atom", "/atom.xml"],
    ["JSON feed", "/feed.json"],
  ]) {
    await expect(
      icons.getByRole("link", { name, exact: true })
    ).toHaveAttribute("href", href);
  }
  await expect(page.locator(".site-footer")).toBeHidden();
  await gotoReady(page, "/?view=plain");
  await expect(page.locator(".site-footer")).toBeVisible();
});

test("a focused control is never hidden behind the panel", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await gotoReady(page, "/?view=desktop");
  for (let index = 0; index < 60; index += 1) {
    await page.keyboard.press("Tab");
    const clear = await page.evaluate(() => {
      const { document } = globalThis;
      const active = document.activeElement as HTMLElement | null;
      const panel = document.querySelector("footer.os-panel");
      if (!active || active === document.body || panel?.contains(active)) {
        return true;
      }
      const box = active.getBoundingClientRect();
      return (
        box.height === 0 || box.bottom <= panel!.getBoundingClientRect().top
      );
    });
    expect(clear).toBe(true);
  }
});

test("the programs open at distinct positions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoReady(page, "/?view=desktop");
  const positions = new Set<string>();
  for (const name of ["Terminal", "Files", "Music"]) {
    await openProgram(page, name);
    const box = await windowByTitle(page, name).boundingBox();
    positions.add(`${Math.round(box!.x)},${Math.round(box!.y)}`);
  }
  expect(positions.size).toBe(3);
});

test.describe("touch devices", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("the Menu and the Terminal do not force the on-screen keyboard up", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const { menu, menuButton } = shell(page);
    await menuButton.click();
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole("searchbox", { name: "Search apps and pages" })
    ).not.toBeFocused();
    await expect(menu.locator(".menu-app:not([hidden])").first()).toBeFocused();
    await menuButton.click();
    await expect(menu).toBeHidden();

    await openProgram(page, "Terminal");
    await expect(
      page.getByRole("textbox", { name: "Command" })
    ).not.toBeFocused();
  });

  test("a program window keeps its title bar and toolbar put while the list scrolls", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    await page.evaluate(() => globalThis.scrollTo(0, 120));
    await openProgram(page, "Files");
    const measure = () =>
      page.evaluate(() => {
        const { document } = globalThis;
        const files = document.querySelector("#window-files")!;
        const bar = files.querySelector(".window-bar")!.getBoundingClientRect();
        const toolbar = files
          .querySelector(".file-toolbar")!
          .getBoundingClientRect();
        const list = files.querySelector<HTMLElement>(".file-list")!;
        return {
          bar: { top: bar.top, bottom: bar.bottom, left: bar.left },
          toolbar: { top: toolbar.top, bottom: toolbar.bottom },
          page: document.scrollingElement!.scrollTop,
          scrolled: list.scrollTop,
          scrollable: list.scrollHeight > list.clientHeight,
        };
      });
    const before = await measure();
    expect(before.scrollable).toBe(true);
    const box = (await page.locator("#window-files .file-list").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let swipe = 0; swipe < 6; swipe += 1) {
      await page.mouse.wheel(0, 900);
    }
    await expect
      .poll(async () => (await measure()).scrolled)
      .toBeGreaterThan(0);
    const after = await measure();
    expect(after.bar).toEqual(before.bar);
    expect(after.toolbar).toEqual(before.toolbar);
    expect(after.page).toBe(before.page);
    await expect(
      windowByTitle(page, "Files").getByRole("button", { name: "Close Files" })
    ).toBeInViewport();
  });

  test("closing a program leaves the page scroll position alone", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    await page.evaluate(() => globalThis.scrollTo(0, 140));
    const before = await page.evaluate(() => globalThis.scrollY);
    expect(before).toBeGreaterThan(0);
    for (const name of ["Terminal", "Files", "Music"]) {
      await openProgram(page, name);
      await windowByTitle(page, name)
        .getByRole("button", { name: `Close ${name}` })
        .click();
      await expect(windowByTitle(page, name)).toBeHidden();
      expect(await page.evaluate(() => globalThis.scrollY)).toBe(before);
    }
  });

  test("the page cannot scroll behind a program, and can again once it closes", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const overflow = () =>
      page.evaluate(
        () =>
          globalThis.getComputedStyle(globalThis.document.documentElement)
            .overflowY
      );
    expect(await overflow()).toBe("visible");
    await openProgram(page, "Terminal");
    expect(await overflow()).toBe("hidden");
    await windowByTitle(page, "Terminal")
      .getByRole("button", { name: "Close Terminal" })
      .click();
    expect(await overflow()).toBe("visible");
  });

  test("the About me links are 44px targets inside the first screen", async ({
    page,
  }) => {
    for (const size of [
      { width: 360, height: 740 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await gotoReady(page, "/?view=desktop");
      const links = page
        .getByRole("navigation", { name: "Start here" })
        .getByRole("link");
      for (const link of await links.all()) {
        const box = (await link.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.y + box.height).toBeLessThanOrEqual(
          size.height - PANEL_CLEARANCE
        );
      }
    }
  });

  test("the icon grid leaves About me inside the first screen", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const title = page.locator("#window-welcome .window-title");
    const box = (await title.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(664);
    const avatar = (await page.locator(".intro-avatar").boundingBox())!;
    expect(avatar.width).toBeLessThanOrEqual(96);
    const labels = await shell(page)
      .icons.locator(".desktop-icon:not([hidden])")
      .evaluateAll((icons) =>
        icons.map((icon) => {
          const label = icon.querySelector("span")!;
          return label.scrollWidth <= icon.clientWidth;
        })
      );
    expect(labels).toHaveLength(17);
    expect(labels.every(Boolean)).toBe(true);
  });

  test("the listed controls are at least 44px high at 390px wide", async ({
    page,
  }) => {
    const small = (selector: string) =>
      page.evaluate((query) => {
        return [...globalThis.document.querySelectorAll(query)]
          .filter((item) => item.getClientRects().length > 0)
          .map((item) => {
            const box = item.getBoundingClientRect();
            return `${query} ${Math.round(box.width)}x${Math.round(box.height)}`;
          })
          .filter((entry) => Number(entry.split("x")[1]) < 44);
      }, selector);
    const checks: [string, string[]][] = [
      ["/blog/remark-smartypants?view=desktop", [".copy-btn", ".share-btn"]],
      ["/work?view=desktop", [".email-copy"]],
      [
        "/blog?view=desktop",
        [".pagefind-ui input", ".tags-link", ".post-tags a"],
      ],
      ["/blog/tags?view=desktop", [".tag-title"]],
      ["/?view=plain", [".plain-nav a", ".plain-brand"]],
    ];
    for (const [path, selectors] of checks) {
      await gotoReady(page, path);
      await page
        .locator(selectors[0])
        .first()
        .waitFor({ state: "visible", timeout: 10_000 });
      for (const selector of selectors) {
        expect(await small(selector)).toEqual([]);
      }
    }
  });

  test("program buttons ignore double tap zoom", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    for (const name of ["Terminal", "Files", "Music"]) {
      await openProgram(page, name);
    }
    const touchActions = await page.evaluate(() =>
      [
        ...globalThis.document.querySelectorAll(
          ".term-tap button, .file-toolbar button, .track-list button, .music-stop"
        ),
      ].map((item) => globalThis.getComputedStyle(item).touchAction)
    );
    expect(touchActions.length).toBeGreaterThan(10);
    expect(new Set(touchActions)).toEqual(new Set(["manipulation"]));
  });
});

test.describe("landscape phones", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 844, height: 390 },
  });

  test("programs sit above the panel with the Terminal input visible and 44px targets", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    for (const name of ["Terminal", "Music"]) {
      await openProgram(page, name);
    }
    const measured = await page.evaluate(() => {
      const { document, innerHeight } = globalThis;
      const panelTop = document
        .querySelector("footer.os-panel")!
        .getBoundingClientRect().top;
      const visible = (selector: string) =>
        [...document.querySelectorAll(selector)].filter(
          (item) => item.getClientRects().length > 0
        );
      const windows = visible(".is-program").map((item) =>
        item.getBoundingClientRect()
      );
      const input = document
        .querySelector("#term-input")!
        .getBoundingClientRect();
      const bar = document
        .querySelector("#window-terminal .window-bar")!
        .getBoundingClientRect();
      const small = visible(
        ".is-program .window-button, .term-tap button, .track-list button, .music-stop"
      )
        .map((item) => item.getBoundingClientRect())
        .filter((box) => box.height < 44 || box.width < 44).length;
      return {
        windowCount: windows.length,
        allAbovePanel: windows.every((box) => box.bottom <= panelTop + 0.5),
        allBelowTop: windows.every((box) => box.top >= 0),
        inputVisible:
          input.height >= 44 &&
          input.top >= bar.bottom &&
          input.bottom <= panelTop + 0.5 &&
          input.bottom <= innerHeight,
        small,
      };
    });
    expect(measured).toEqual({
      windowCount: 2,
      allAbovePanel: true,
      allBelowTop: true,
      inputVisible: true,
      small: 0,
    });
  });

  test("the Menu keeps both session buttons inside the viewport", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const { menu, menuButton } = shell(page);
    await menuButton.click();
    await expect(menu).toBeVisible();
    const measured = await page.evaluate(() => {
      const { document, innerHeight, innerWidth } = globalThis;
      const panelTop = document
        .querySelector("footer.os-panel")!
        .getBoundingClientRect().top;
      const places = [...document.querySelectorAll(".menu-place")].map((item) =>
        item.getBoundingClientRect()
      );
      const categories = [...document.querySelectorAll(".menu-category")].map(
        (item) => item.getBoundingClientRect().height
      );
      return {
        placeCount: places.length,
        inside: places.every(
          (box) =>
            box.top >= 0 &&
            box.left >= 0 &&
            box.right <= innerWidth &&
            box.bottom <= Math.min(innerHeight, panelTop) + 0.5 &&
            box.height >= 44
        ),
        categories: Math.min(...categories),
      };
    });
    expect(measured.placeCount).toBe(2);
    expect(measured.inside).toBe(true);
    expect(measured.categories).toBeGreaterThanOrEqual(44);
  });

  test("About me does not wrap mid-word", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    const clipped = await page.evaluate(
      () =>
        [...globalThis.document.querySelectorAll("#window-welcome *")].filter(
          (item) => item.scrollWidth > item.clientWidth + 1
        ).length
    );
    expect(clipped).toBe(0);
  });
});

test.describe("large text on a narrow phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
  });

  test("200% text does not scroll the page sideways or chop Terminal words", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    await page.evaluate(() => {
      globalThis.document.documentElement.style.fontSize = "200%";
    });
    const fits = () =>
      page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth
      );
    expect(await fits()).toBe(true);
    const clippedLabels = await shell(page)
      .icons.locator(".desktop-icon:not([hidden])")
      .evaluateAll(
        (icons) =>
          icons.filter(
            (icon) => icon.querySelector("span")!.scrollWidth > icon.clientWidth
          ).length
      );
    expect(clippedLabels).toBe(0);
    await openProgram(page, "Terminal");
    expect(await fits()).toBe(true);
    const chopped = await page.evaluate(
      () =>
        [...globalThis.document.querySelectorAll(".term-tap button")].filter(
          (item) => item.scrollWidth > item.clientWidth
        ).length
    );
    expect(chopped).toBe(0);
  });
});

const PHONE_WIDTHS = [320, 360, 390, 414];
const PHONE_PATHS = [
  "/",
  "/blog",
  "/blog/remark-smartypants",
  "/now",
  "/work",
  "/uses",
  "/colophon",
  "/projects/mapcairn",
  "/projects/geolint",
  "/nope",
];

for (const width of PHONE_WIDTHS) {
  for (const view of ["desktop", "plain"]) {
    for (const path of PHONE_PATHS) {
      test(`nothing overflows ${width}px wide on ${path} in ${view} view`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await gotoReady(page, `${path}?view=${view}`);
        if (view === "desktop") {
          for (const name of ["Terminal", "Files", "Music"]) {
            await openProgram(page, name);
          }
        }
        const overflow = await page.evaluate(() => {
          const { document, innerWidth } = globalThis;
          const offenders = [...document.body.querySelectorAll("*")]
            .filter((item) => !item.closest("pre, .astro-code, #os-menu"))
            .filter((item) => {
              const box = item.getBoundingClientRect();
              return (
                box.width > 1 &&
                box.height > 1 &&
                (box.right > innerWidth + 0.5 || box.left < -0.5)
              );
            })
            .map(
              (item) =>
                `${item.tagName.toLowerCase()}.${String(item.className)}`
            );
          return {
            page: document.documentElement.scrollWidth <= innerWidth,
            offenders,
          };
        });
        expect(overflow).toEqual({ page: true, offenders: [] });
      });
    }
  }
}

test("a long code block wraps instead of scrolling sideways on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, "/blog/remark-smartypants?view=desktop");
  const blocks = page.locator("article pre");
  await expect(blocks.first()).toBeVisible();
  const fits = await blocks.evaluateAll((items) =>
    items.map((item) => item.scrollWidth <= item.clientWidth)
  );
  expect(fits.length).toBeGreaterThan(0);
  expect(fits.every(Boolean)).toBe(true);
});

test("the Terminal is on the desktop and in the panel, not only in the Menu", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const { icons, panel } = shell(page);
  for (const name of ["Terminal", "Files", "Music"]) {
    await expect(
      icons.getByRole("button", { name, exact: true })
    ).toBeVisible();
  }
  await panel.getByRole("button", { name: "Terminal", exact: true }).click();
  await expect(windowByTitle(page, "Terminal")).toBeVisible();
  await gotoReady(page, "/?view=plain");
  await expect(
    icons.getByRole("button", { name: "Terminal", exact: true })
  ).toBeHidden();
});

test.describe("desktop polish", () => {
  test("a focused window-list button shows its whole ring inside its container", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    await page.keyboard.press("Tab");
    const button = shell(page).windowList.getByRole("button").first();
    await button.focus();
    await expect(button).toBeFocused();
    const fit = await page.evaluate(() => {
      const item = globalThis.document.activeElement as HTMLElement;
      const box = item.getBoundingClientRect();
      const style = getComputedStyle(item);
      const reach =
        Number.parseFloat(style.outlineWidth) +
        Number.parseFloat(style.outlineOffset);
      const clip = item.parentElement!.getBoundingClientRect();
      return {
        visible: style.outlineStyle !== "none",
        left: box.left - reach - clip.left,
        right: clip.right - (box.right + reach),
        top: box.top - reach - clip.top,
        bottom: clip.bottom - (box.bottom + reach),
      };
    });
    expect(fit.visible).toBe(true);
    for (const side of [fit.left, fit.right, fit.top, fit.bottom]) {
      expect(side).toBeGreaterThanOrEqual(-0.5);
    }
  });

  test("print is black on white, without the wallpaper", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    await page.emulateMedia({ media: "print" });
    const paint = await page.evaluate(() => {
      const read = (element: Element) => {
        const style = getComputedStyle(element);
        return [style.backgroundColor, style.backgroundImage];
      };
      return [
        read(globalThis.document.documentElement),
        read(globalThis.document.body),
      ];
    });
    expect(paint).toEqual([
      ["rgb(255, 255, 255)", "none"],
      ["rgb(255, 255, 255)", "none"],
    ]);
  });

  for (const width of [1024, 1280]) {
    test(`at ${width}px the window titles are whole and the Malak button is tidy`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoReady(page, "/?view=desktop");
      const titles = await page.evaluate(() =>
        [
          ...globalThis.document.querySelectorAll<HTMLElement>(
            ".os-window:not([hidden]) .window-title"
          ),
        ].map((title) => [
          title.textContent,
          title.scrollWidth <= title.clientWidth,
        ])
      );
      expect(titles.length).toBeGreaterThanOrEqual(4);
      expect(titles.filter(([, whole]) => !whole)).toEqual([]);
      const button = await page.evaluate(() => {
        const link =
          globalThis.document.querySelector<HTMLElement>(".window-malak li a")!;
        const style = getComputedStyle(link);
        const content = link.getBoundingClientRect();
        const range = globalThis.document.createRange();
        range.selectNodeContents(link);
        const text = range.getBoundingClientRect();
        return {
          align: style.textAlign,
          ratio:
            Number.parseFloat(style.lineHeight) /
            Number.parseFloat(style.fontSize),
          roomLeft: text.left - content.left,
          roomRight: content.right - text.right,
          wide: content.width >= text.width,
        };
      });
      expect(button.align).toBe("center");
      expect(button.ratio).toBeGreaterThanOrEqual(1.3);
      expect(button.wide).toBe(true);
      expect(Math.abs(button.roomLeft - button.roomRight)).toBeLessThan(2);
    });
  }

  test("the Menu shows the empty message in the list and its footer buttons stay put", async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const { menu, menuButton } = shell(page);
    await menuButton.click();
    const close = menu.locator("[data-menu-close-all]");
    await expect(close).toHaveAttribute("title", "Close all windows");
    await expect(menu.locator("[data-menu-plain]")).toHaveAttribute(
      "title",
      "Plain view"
    );
    const before = (await close.boundingBox())!.y;
    await menu.getByRole("searchbox").fill("zzzzzz");
    const message = menu.getByText("Nothing matches that search.");
    await expect(message).toBeVisible();
    expect((await close.boundingBox())!.y).toBe(before);
    const places = (await menu.locator(".menu-places").boundingBox())!;
    const box = (await message.boundingBox())!;
    expect(box.x).toBeGreaterThan(places.x + places.width);
    expect(box.y).toBeLessThan(places.y + 120);
  });

  test("a maximised window shows the restore glyph", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    const about = page.locator("#window-welcome");
    const button = about.getByRole("button", {
      name: "Maximise About me",
      exact: true,
    });
    const visible = (selector: string) =>
      about.locator(`[data-maximise] ${selector}`).isVisible();
    expect(await visible("[data-icon-maximise]")).toBe(true);
    expect(await visible("[data-icon-restore]")).toBe(false);
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveAttribute("title", "Restore");
    expect(await visible("[data-icon-maximise]")).toBe(false);
    expect(await visible("[data-icon-restore]")).toBe(true);
    await button.click();
    await expect(button).toHaveAttribute("title", "Maximise");
    expect(await visible("[data-icon-restore]")).toBe(false);
  });

  test("a post keeps its reading time on its own line", async ({ page }) => {
    await gotoReady(page, "/blog/remark-smartypants?view=desktop");
    const rail = page.locator(".post-rail");
    const date = (await rail.locator("time").first().boundingBox())!;
    const read = (await rail.locator(".read-time").boundingBox())!;
    expect(read.y).toBeGreaterThanOrEqual(date.y + date.height - 1);
    await expect(rail.locator(".read-time")).toContainText(/min read/i);
  });

  test("in plain view the blog index lines up with the nav and has no shortcut hint", async ({
    page,
  }) => {
    await gotoReady(page, "/blog?view=plain");
    const lefts = await page.evaluate(() =>
      [".plain-brand", ".window-info", ".page-title", ".search-wrapper"].map(
        (selector) =>
          Math.round(
            globalThis.document.querySelector(selector)!.getBoundingClientRect()
              .left
          )
      )
    );
    expect(new Set(lefts).size).toBe(1);
    await expect(page.locator(".pf-key")).toHaveCount(0);
  });

  test("search finds a post by the last word of a paragraph", async ({
    page,
  }) => {
    await gotoReady(page, "/blog?view=desktop");
    const found = await page.evaluate(async () => {
      interface Hit {
        data(): Promise<{ url: string; excerpt: string }>;
      }
      const url = "/pagefind/pagefind.js";
      const pagefind = (await import(/* @vite-ignore */ url)) as {
        search(term: string): Promise<{ results: Hit[] }>;
      };
      const search = await pagefind.search("trade");
      return Promise.all(search.results.map((hit) => hit.data()));
    });
    const post = found.find((hit) => hit.url.includes("remark-smartypants"));
    expect(post).toBeDefined();
    expect(post?.excerpt).toMatch(/<mark>trade\.?<\/mark>/);
  });

  test("the search index holds post text only, not the desktop chrome", async ({
    page,
  }) => {
    await gotoReady(page, "/blog?view=desktop");
    const found = await page.evaluate(async () => {
      type Hit = {
        url: string;
        excerpt: string;
        meta: { title: string };
      };
      type Found = { results: { data: () => Promise<Hit> }[] };
      const pagefind: { search: (query: string | null) => Promise<Found> } =
        await import(
          /* @vite-ignore */ new URL("/pagefind/pagefind.js", location.origin)
            .href
        );
      const everything = await pagefind.search(null);
      const hit = await pagefind.search("crossbowmen");
      const data = await Promise.all(hit.results.map((r) => r.data()));
      const all = await Promise.all(everything.results.map((r) => r.data()));
      return {
        total: everything.results.length,
        urls: data.map((d) => d.url),
        excerpts: [...data, ...all].map((d) => d.excerpt),
        titles: all.map((d) => d.meta.title),
      };
    });
    expect(found.urls.some((url) => url.includes("age-of-empires-ii"))).toBe(
      true
    );
    expect(found.total).toBeGreaterThanOrEqual(10);
    for (const excerpt of found.excerpts) {
      expect(excerpt).not.toMatch(/Terminal|neofetch|DateName/);
    }
    expect(found.titles).toContain("Age of Empires II");
  });

  test("the blog search box uses the site's rounded font", async ({ page }) => {
    await gotoReady(page, "/blog?view=desktop");
    const input = page.locator("pagefind-searchbox input").first();
    await expect(input).toBeVisible();
    const style = await input.evaluate((item) => {
      const computed = getComputedStyle(item);
      return [computed.fontFamily, computed.borderTopLeftRadius];
    });
    expect(style[0]).not.toMatch(/mono/i);
    expect(Number.parseFloat(style[1])).toBeGreaterThan(0);
  });
});

test.describe("phone polish", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("wrapped petal rows hang under their description", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    await openProgram(page, "Terminal");
    await page.locator("#term-input").fill("petal list");
    await page.locator("#term-input").press("Enter");
    const row = page.locator(".term-log p.t-hang").first();
    await expect(row).toBeVisible();
    const indent = await row.evaluate((item) => {
      const style = getComputedStyle(item);
      return [style.paddingLeft, style.textIndent];
    });
    expect(Number.parseFloat(indent[0])).toBeGreaterThan(0);
    expect(Number.parseFloat(indent[1])).toBe(-Number.parseFloat(indent[0]));
  });

  test("the open Menu locks the page behind it and keeps the scroll position", async ({
    page,
  }) => {
    await gotoReady(page, "/blog?view=desktop");
    await page.evaluate(() => globalThis.scrollTo(0, 400));
    const start = await page.evaluate(() => globalThis.scrollY);
    expect(start).toBeGreaterThan(100);
    const { menu, menuButton } = shell(page);
    await menuButton.tap();
    await expect(menu).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/has-open-menu/);
    const box = (await menu.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => globalThis.scrollY)).toBe(start);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(page.locator("html")).not.toHaveClass(/has-open-menu/);
    expect(await page.evaluate(() => globalThis.scrollY)).toBe(start);
  });

  test("the Software title is never broken mid-word and targets are 44px", async ({
    page,
  }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await gotoReady(page, "/?view=desktop");
      const title = await page.locator(".software-title").boundingBox();
      expect(title!.height).toBeLessThan(30);
      const small = await page.evaluate(() =>
        [
          ...globalThis.document.querySelectorAll(
            ".app-actions a, .window-personal li a, .os-panel .panel-button, .os-panel .panel-menu"
          ),
        ]
          .filter((item) => item.getClientRects().length > 0)
          .map((item) => {
            const box = item.getBoundingClientRect();
            return [item.className, box.width, box.height] as const;
          })
          .filter(([, w, h]) => w < 43.5 || h < 43.5)
      );
      expect(small).toEqual([]);
    }
  });

  test("blog post titles are at least 44px tall", async ({ page }) => {
    await gotoReady(page, "/blog?view=desktop");
    const heights = await page
      .locator(".post-title")
      .evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().height)
      );
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(43.5);
  });

  test("Files names stay on one line with the full name in a tooltip", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await gotoReady(page, "/?view=desktop");
    await openProgram(page, "Files");
    const names = await page
      .locator(".file-list li > a")
      .evaluateAll((links) =>
        links.map((link) => [
          link.getBoundingClientRect().height < 30,
          link.getAttribute("title") === link.textContent,
        ])
      );
    expect(names.length).toBeGreaterThan(0);
    for (const [oneLine, titled] of names) {
      expect(oneLine).toBe(true);
      expect(titled).toBe(true);
    }
  });

  test("at 200% text on 320px the Menu labels and the search box are not clipped", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await gotoReady(page, "/?view=desktop");
    await page.evaluate(() => {
      globalThis.document.documentElement.style.fontSize = "200%";
    });
    const { menu, menuButton } = shell(page);
    await menuButton.tap();
    await expect(menu).toBeVisible();
    const report = await page.evaluate(() => {
      const input =
        globalThis.document.querySelector<HTMLElement>("#menu-search-input")!;
      const search = input.getBoundingClientRect();
      const places = [
        ...globalThis.document.querySelectorAll<HTMLElement>(".menu-place"),
      ].map((item) => {
        const box = item.getBoundingClientRect();
        return {
          below: box.top >= search.bottom - 0.5,
          inside: box.right <= globalThis.innerWidth + 0.5,
          labelFits: item.scrollWidth <= item.clientWidth + 1,
        };
      });
      return { places, inputFits: search.right <= globalThis.innerWidth };
    });
    expect(report.inputFits).toBe(true);
    for (const place of report.places) {
      expect(place).toEqual({ below: true, inside: true, labelFits: true });
    }
  });
});

test.describe("landscape phone polish", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 844, height: 390 },
  });

  test("the Menu list gets most of the height", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    const { menu, menuButton } = shell(page);
    await menuButton.tap();
    await expect(menu).toBeVisible();
    const list = (await menu.locator(".menu-apps").boundingBox())!;
    expect(list.height).toBeGreaterThanOrEqual(150);
    const sheet = (await menu.boundingBox())!;
    expect(sheet.y).toBeGreaterThanOrEqual(0);
  });
});

test.describe("Menu width", () => {
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [820, 1180],
    [1440, 900],
  ]) {
    test(`the Menu never scrolls sideways at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await gotoReady(page, "/?view=desktop");
      const { menu, menuButton } = shell(page);
      await menuButton.click();
      await expect(menu).toBeVisible();
      const overflowing = await menu.evaluate((root) =>
        [root, ...root.querySelectorAll("*")]
          .filter(
            (el) =>
              el.clientWidth > 0 &&
              getComputedStyle(el).overflowX !== "hidden" &&
              el.scrollWidth > el.clientWidth + 1
          )
          .map((el) => `${el.tagName}.${el.className}`)
      );
      expect(overflowing).toEqual([]);
    });
  }
});

const PROJECT_PAGES = [
  {
    slug: "mapcairn",
    title: "MapCairn",
    repo: "https://github.com/MapCairn/mapcairn",
  },
  {
    slug: "geolint",
    title: "geolint",
    repo: "https://github.com/MapCairn/geolint",
  },
] as const;

for (const project of PROJECT_PAGES) {
  test(`${project.title} has a project page with a source link`, async ({
    page,
  }) => {
    await gotoReady(page, `/projects/${project.slug}`);
    await expect(
      page.getByRole("heading", { level: 1, name: project.title, exact: true })
    ).toBeVisible();
    const source = page.getByRole("link", {
      name: `${project.title} on GitHub`,
      exact: true,
    });
    await expect(source).toHaveAttribute("href", project.repo);
    await expect(source).toHaveAttribute("rel", "noopener noreferrer");
    await expect(
      page.getByRole("link", { name: "Back", exact: true })
    ).toHaveAttribute("href", "/");
  });

  test(`${project.title} page reads in the plain view`, async ({ page }) => {
    await gotoReady(page, `/projects/${project.slug}?view=plain`);
    await expect(
      page.getByRole("heading", { level: 1, name: project.title, exact: true })
    ).toBeVisible();
    await expect(page.locator(".plain-nav")).toBeVisible();
  });

  test(`the Projects window links to the ${project.title} write-up`, async ({
    page,
  }) => {
    await gotoReady(page, "/?view=desktop");
    const link = windowByTitle(page, "Projects").locator(
      `a[href="/projects/${project.slug}"]`
    );
    await expect(link).toHaveText(`About ${project.title}`);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/projects/${project.slug}$`));
  });
}

test.describe("fixed desktop", () => {
  const pageScrolls = (page: Page) =>
    page.evaluate(
      () =>
        globalThis.document.documentElement.scrollHeight >
        globalThis.innerHeight
    );

  async function dragBy(page: Page, title: string, dx: number, dy: number) {
    const bar = windowByTitle(page, title).locator(".window-bar");
    const box = await bar.boundingBox();
    if (!box) {
      throw new Error(`no title bar for ${title}`);
    }
    const x = box.x + box.width / 4;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
  }

  test("the home page does not scroll and its windows stay above the panel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    expect(await pageScrolls(page)).toBe(false);
    const panelTop = (await shell(page).panel.boundingBox())?.y ?? 0;
    for (const { title } of HOME_WINDOWS) {
      const box = await windowByTitle(page, title).boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
        panelTop + 1
      );
    }
  });

  test("a window scrolls its own content, not the page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
    await gotoReady(page, "/?view=desktop");
    const content = windowByTitle(page, "Projects").locator(".window-content");
    expect(
      await content.evaluate((el) => el.scrollHeight > el.clientHeight)
    ).toBe(true);
    await content.evaluate((el) => {
      el.scrollTop = 200;
    });
    expect(await content.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await pageScrolls(page)).toBe(false);
  });

  test("a post scrolls inside its window and the progress bar follows it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 700 });
    await gotoReady(page, "/blog/turning-28?view=desktop");
    expect(await pageScrolls(page)).toBe(false);
    const content = page.locator(".window-reader > .window-content");
    const bar = page.locator("#reading-progress");
    await expect(bar).toHaveCSS("transform", /matrix\(0,/);
    await content.evaluate((el) => {
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    });
    await expect
      .poll(() => bar.evaluate((el) => (el as HTMLElement).style.transform))
      .toMatch(/scaleX\(0\.[3-7]/);
  });

  test("short screens keep the scrolling page and fixed windows", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await gotoReady(page, "/?view=desktop");
    expect(await pageScrolls(page)).toBe(true);
    const personal = windowByTitle(page, "Personal");
    const before = await personal.boundingBox();
    await dragBy(page, "Personal", -100, 40);
    expect(await personal.boundingBox()).toEqual(before);
  });

  test("a window moves by its title bar and the others stay put", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    const personal = windowByTitle(page, "Personal");
    const malak = windowByTitle(page, "Malak");
    const before = await personal.boundingBox();
    const malakBefore = await malak.boundingBox();
    await dragBy(page, "Personal", -200, 60);
    const after = await personal.boundingBox();
    expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(-200);
    expect(Math.round((after?.y ?? 0) - (before?.y ?? 0))).toBe(60);
    expect(await malak.boundingBox()).toEqual(malakBefore);
    expect(await pageScrolls(page)).toBe(false);
  });

  test("a window cannot be dragged off the desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    const panelTop = (await shell(page).panel.boundingBox())?.y ?? 0;
    await dragBy(page, "Personal", 0, -3000);
    expect((await windowByTitle(page, "Personal").boundingBox())?.y).toBe(0);
    await dragBy(page, "Personal", 0, 3000);
    const bar = await windowByTitle(page, "Personal")
      .locator(".window-bar")
      .boundingBox();
    expect(bar?.y ?? 0).toBeLessThan(panelTop);
    await dragBy(page, "Personal", 3000, 0);
    expect(
      (await windowByTitle(page, "Personal").boundingBox())?.x ?? 0
    ).toBeLessThan(1440);
  });

  test("a minimised window keeps its place when the screen is resized", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    const personal = windowByTitle(page, "Personal");
    await dragBy(page, "Personal", -200, 60);
    const before = await personal.boundingBox();
    await personal.getByRole("button", { name: "Minimise Personal" }).click();
    await expect(personal).toBeHidden();
    for (const width of [1400, 1360, 1320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
    }
    await shell(page)
      .windowList.getByRole("button", { name: "Personal" })
      .click();
    await expect(personal).toBeVisible();
    const after = await personal.boundingBox();
    expect(Math.abs((after?.x ?? 0) - (before?.x ?? 0))).toBeLessThan(2);
    expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(2);
  });

  test("Alt with the arrow keys moves the focused window", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    const malak = windowByTitle(page, "Malak");
    const before = await malak.boundingBox();
    await malak.focus();
    await page.keyboard.press("Alt+ArrowLeft");
    await page.keyboard.press("Alt+Shift+ArrowUp");
    const after = await malak.boundingBox();
    expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(-16);
    expect(Math.round((after?.y ?? 0) - (before?.y ?? 0))).toBe(-64);
  });

  test("a double click on the title bar maximises and restores", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    const personal = windowByTitle(page, "Personal");
    const bar = personal.locator(".window-bar");
    await bar.dblclick({ position: { x: 40, y: 20 } });
    await expect(personal).toHaveClass(/is-maximised/);
    await bar.dblclick({ position: { x: 40, y: 20 } });
    await expect(personal).not.toHaveClass(/is-maximised/);
  });

  test("the window that was clicked comes to the front", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, "/?view=desktop");
    await dragBy(page, "Malak", 0, -200);
    await dragBy(page, "Personal", 0, 150);
    const personal = windowByTitle(page, "Personal");
    await personal.locator(".window-bar").click({ position: { x: 40, y: 20 } });
    const topmost = await personal.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = globalThis.document.elementFromPoint(
        box.x + box.width / 2,
        box.y + 20
      );
      return el.contains(hit);
    });
    expect(topmost).toBe(true);
  });
});
