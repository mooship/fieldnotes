import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const HOME_WINDOWS = [
  { id: "window-welcome", title: "About me", icon: "Hello" },
  { id: "window-projects", title: "Projects", icon: "Projects" },
  { id: "window-personal", title: "Personal", icon: "Personal" },
] as const;

async function gotoReady(page: Page, path: string) {
  await page.goto(path);
  const expectedView = path.includes("view=plain") ? "plain" : "desktop";
  await expect(page.locator("html")).toHaveAttribute("data-view", expectedView);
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
  await expect(names).toHaveCount(15);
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

test("phone desktop icons form a four column grid", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page, "/?view=desktop");
  const lefts = await shell(page)
    .icons.locator(".desktop-icon:not([hidden])")
    .evaluateAll((icons) =>
      icons.map((icon) => Math.round(icon.getBoundingClientRect().left))
    );
  expect(lefts).toHaveLength(15);
  expect(new Set(lefts).size).toBe(4);
  expect(lefts.slice(0, 4)).toEqual(lefts.slice(4, 8));
  expect(lefts.slice(8, 12)).toEqual(lefts.slice(0, 4));
  expect(lefts.slice(12)).toEqual(lefts.slice(0, 3));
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
    paper: "rgb(244, 244, 242)",
    ink: "rgb(43, 43, 43)",
    taskbar: "rgb(43, 43, 43)",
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

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const width of [320, 1280]) {
  for (const path of [
    "/?view=desktop",
    "/?view=plain",
    "/blog",
    "/blog/local-elections-4-november",
    "/now",
    "/work",
    "/uses",
    "/colophon",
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
  await files.getByRole("button", { name: "Name", exact: true }).click();
  await expect(
    files.getByRole("button", { name: "Name", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  const names = await files
    .locator("[data-files] li")
    .evaluateAll((rows) =>
      rows.map((row) => (row as HTMLElement).dataset.name ?? "")
    );
  expect(names).toEqual([...names].sort());
});

test("Invaders starts and Music plays and stops", async ({ page }) => {
  await gotoReady(page, "/?view=desktop");
  await openProgram(page, "Invaders");
  const game = windowByTitle(page, "Invaders");
  await game.getByRole("button", { name: "Start", exact: true }).click();
  await expect(game.locator("[data-game-text]")).not.toBeEmpty();
  await game.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(game.getByRole("status")).toContainText("Paused");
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
  await expect(page.locator("#window-invaders")).toBeHidden();
  await gotoReady(page, "/?view=desktop");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#window-music")).toBeHidden();
});

test("sound is on by default and the toggle remembers being switched off", async ({
  page,
}) => {
  await gotoReady(page, "/?view=desktop");
  const toggle = shell(page).panel.getByRole("button", { name: "Sound" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.reload();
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

test("the four programs open at distinct positions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoReady(page, "/?view=desktop");
  const positions = new Set<string>();
  for (const name of ["Terminal", "Files", "Invaders", "Music"]) {
    await openProgram(page, name);
    const box = await windowByTitle(page, name).boundingBox();
    positions.add(`${Math.round(box!.x)},${Math.round(box!.y)}`);
  }
  expect(positions.size).toBe(4);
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
    for (const name of ["Terminal", "Files", "Invaders", "Music"]) {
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
    expect(labels).toHaveLength(15);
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

  test("quick taps on the game controls are all kept", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    await openProgram(page, "Invaders");
    const board = page.locator("[data-game-text]");
    const column = async () =>
      (await board.textContent())!.split("\n").at(-1)!.indexOf("^");
    await expect.poll(column).toBeGreaterThanOrEqual(0);
    const start = await column();
    await page.evaluate(() => {
      const left = globalThis.document.querySelector<HTMLButtonElement>(
        '[data-game-action="left"]'
      )!;
      left.click();
      left.click();
      left.click();
    });
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect.poll(column).toBe(start - 3);
  });

  test("program buttons ignore double tap zoom", async ({ page }) => {
    await gotoReady(page, "/?view=desktop");
    for (const name of ["Terminal", "Files", "Invaders", "Music"]) {
      await openProgram(page, name);
    }
    const touchActions = await page.evaluate(() =>
      [
        ...globalThis.document.querySelectorAll(
          ".term-tap button, .file-toolbar button, .game-controls button, .track-list button, .music-stop"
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
    for (const name of ["Terminal", "Invaders", "Music"]) {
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
        ".is-program .window-button, .term-tap button, .game-controls button, .track-list button, .music-stop"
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
      windowCount: 3,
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
          for (const name of ["Terminal", "Files", "Invaders", "Music"]) {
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
  for (const name of ["Terminal", "Files", "Invaders", "Music"]) {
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
