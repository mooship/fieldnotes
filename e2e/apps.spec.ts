import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function gotoReady(page: Page, path = "/?view=desktop") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  await expect(page.locator("html")).toHaveAttribute(
    "data-desktop-ready",
    "true"
  );
  await page.evaluate(() => globalThis.document.fonts.ready);
}

function shell(page: Page) {
  return {
    menuButton: page
      .locator("footer.os-panel")
      .getByRole("button", { name: "Menu", exact: true }),
    menu: page.locator("#os-menu"),
    icons: page.getByRole("navigation", { name: "Desktop", exact: true }),
  };
}

async function openFromMenu(page: Page, name: string, title = name) {
  const { menu, menuButton } = shell(page);
  await menuButton.click();
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await expect(menu).toBeHidden();
  const win = page.getByRole("region", { name: title, exact: true });
  await expect(win).toBeVisible();
  if (name === "Settings") {
    await expect(win.locator("[data-settings]")).toHaveAttribute(
      "data-ready",
      "true"
    );
  }
  return win;
}

/** Everything that must stay inside the viewport when the text is large. */
async function overflowReport(page: Page) {
  return page.evaluate(() => {
    const { document, innerWidth } = globalThis;
    const outside = [
      ...document.querySelectorAll(
        ".os-window:not([hidden]), .os-panel, .desktop-icons"
      ),
    ]
      .filter((item) => {
        const box = item.getBoundingClientRect();
        return box.left < -1 || box.right > innerWidth + 1;
      })
      .map((item) => item.className);
    return {
      scrollWidthFits: document.documentElement.scrollWidth <= innerWidth,
      outside,
    };
  });
}

test("the overflow check can fail", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page);
  expect(await overflowReport(page)).toEqual({
    scrollWidthFits: true,
    outside: [],
  });
  await page.evaluate(() => {
    const wide = globalThis.document.createElement("div");
    wide.style.cssText = "width: 600px; height: 10px";
    globalThis.document.querySelector(".os-window")!.append(wide);
    globalThis.document.querySelector<HTMLElement>(".os-window")!.style.width =
      "600px";
  });
  expect((await overflowReport(page)).outside.length).toBeGreaterThan(0);
});

for (const app of [
  { menu: "Settings", title: "Settings", refocus: "icon" },
  { menu: "System Monitor", title: "System Monitor", refocus: "menu" },
  { menu: "About Petrichor", title: "About Petrichor", refocus: "menu" },
] as const) {
  test(`${app.title} opens from the Menu and closes with focus restored`, async ({
    page,
  }) => {
    await gotoReady(page);
    const { icons, menuButton } = shell(page);
    const win = await openFromMenu(page, app.menu, app.title);
    await expect(win).toBeFocused();
    await win
      .getByRole("button", { name: `Close ${app.title}`, exact: true })
      .click();
    await expect(win).toBeHidden();
    if (app.refocus === "icon") {
      await expect(
        icons.getByRole("button", { name: app.title, exact: true })
      ).toBeFocused();
    } else {
      await expect(menuButton).toBeFocused();
    }
    await openFromMenu(page, app.menu, app.title);
    await page.keyboard.press("Escape");
    await expect(win).toBeHidden();
  });

  test(`${app.title} has no axe violations`, async ({ page }) => {
    await gotoReady(page);
    await openFromMenu(page, app.menu, app.title);
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("About shows the release line, build date and facts", async ({ page }) => {
  await gotoReady(page);
  const about = await openFromMenu(page, "About Petrichor");
  await expect(
    about.getByRole("heading", {
      level: 2,
      name: /^Petrichor 1\.0 \([A-Za-z]+\)$/,
    })
  ).toBeVisible();
  await expect(
    about.getByText(/^Built on \d{1,2} [A-Za-z]+ \d{4}$/)
  ).toBeVisible();
  await expect(
    about.getByText("Astro, prerendered to static pages")
  ).toBeVisible();
  await expect(
    about.getByText("Cloudflare Workers", { exact: true })
  ).toBeVisible();
  await expect(about.getByText("Ubuntu Sans and JetBrains Mono")).toBeVisible();
  for (const label of ["Posts", "Pages", "Programs"]) {
    await expect(
      about.locator("dt", { hasText: new RegExp(`^${label}$`) })
    ).toBeVisible();
  }
});

test("Settings can open About Petrichor and closing About returns focus to the link", async ({
  page,
}) => {
  await gotoReady(page);
  const settings = await openFromMenu(page, "Settings");
  const link = settings.getByRole("button", {
    name: "About Petrichor",
    exact: true,
  });
  await link.click();
  const about = page.getByRole("region", {
    name: "About Petrichor",
    exact: true,
  });
  await expect(about).toBeVisible();
  await about.getByRole("button", { name: "Close About Petrichor" }).click();
  await expect(link).toBeFocused();
});

test("Settings choices persist across a reload and Reset restores the defaults", async ({
  page,
}) => {
  await gotoReady(page);
  const html = page.locator("html");
  const settings = await openFromMenu(page, "Settings");
  await settings.getByRole("radio", { name: "Clay" }).check();
  await settings.getByRole("radio", { name: "Larger" }).check();
  await settings.getByRole("radio", { name: "Always reduce" }).check();
  await expect(html).toHaveAttribute("data-accent", "clay");
  await expect(html).toHaveAttribute("data-motion", "reduce");
  await expect(html).toHaveCSS("font-size", "20px");
  expect(await accentButton(page)).toBe("#9b4a27");
  expect(
    await page.evaluate(() => ({
      accent: localStorage.getItem("timothybrits-accent"),
      size: localStorage.getItem("timothybrits-text-size"),
      motion: localStorage.getItem("timothybrits-motion"),
    }))
  ).toEqual({ accent: "clay", size: "larger", motion: "reduce" });

  await page.reload();
  await expect(html).toHaveAttribute("data-view", "desktop");
  await expect(html).toHaveAttribute("data-accent", "clay");
  await expect(html).toHaveCSS("font-size", "20px");
  const again = await openFromMenu(page, "Settings");
  await expect(again.getByRole("radio", { name: "Clay" })).toBeChecked();
  await expect(again.getByRole("radio", { name: "Larger" })).toBeChecked();
  await expect(
    again.getByRole("radio", { name: "Always reduce" })
  ).toBeChecked();

  await again.getByRole("button", { name: "Reset appearance" }).click();
  await expect(html).toHaveAttribute("data-accent", "fern");
  await expect(html).toHaveAttribute("data-motion", "system");
  await expect(html).toHaveCSS("font-size", "16px");
  await expect(again.getByRole("radio", { name: "Fern" })).toBeChecked();
  await expect(again.getByRole("radio", { name: "Default" })).toBeChecked();
  await expect(
    again.getByRole("radio", { name: "Follow system" })
  ).toBeChecked();
  expect(
    await page.evaluate(() => [
      localStorage.getItem("timothybrits-accent"),
      localStorage.getItem("timothybrits-text-size"),
      localStorage.getItem("timothybrits-motion"),
    ])
  ).toEqual([null, null, null]);
  await page.reload();
  await expect(html).toHaveAttribute("data-accent", "fern");
});

test("settings survive a soft navigation", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("timothybrits-accent", "clay");
    localStorage.setItem("timothybrits-text-size", "large");
  });
  await gotoReady(page);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-accent", "clay");
  await shell(page)
    .icons.getByRole("link", { name: "Now", exact: true })
    .click();
  await expect(page).toHaveURL(/\/now$/);
  await expect(html).toHaveAttribute("data-accent", "clay");
  await expect(html).toHaveCSS("font-size", "18px");
});

const accentButton = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(globalThis.document.documentElement)
      .getPropertyValue("--accent-btn")
      .trim()
  );

test("a first visit gets Fern green, and an unknown or retired id falls back to it", async ({
  page,
}) => {
  await gotoReady(page);
  await expect(page.locator("html")).toHaveAttribute("data-accent", "fern");
  expect(await accentButton(page)).toBe("#3a7227");
  for (const legacy of ["sage", "petrol", "nonsense"]) {
    await page.evaluate(
      (value) => localStorage.setItem("timothybrits-accent", value),
      legacy
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-accent", "fern");
    expect(await accentButton(page)).toBe("#3a7227");
  }
});

test("a visitor with Rain stored keeps blue", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("timothybrits-accent", "rain");
  });
  await gotoReady(page);
  await expect(page.locator("html")).toHaveAttribute("data-accent", "rain");
  expect(await accentButton(page)).toBe("#3c5da6");
});

test("a stored accent and text size are applied before first paint and before the page-load scripts", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("timothybrits-accent", "rowan");
    localStorage.setItem("timothybrits-text-size", "large");
    localStorage.setItem("timothybrits-motion", "reduce");
    const snap = () => {
      const root = globalThis.document.documentElement;
      const style = getComputedStyle(root);
      return {
        accent: root.dataset.accent,
        motion: root.dataset.motion,
        button: style.getPropertyValue("--accent-btn").trim(),
        fontSize: style.fontSize,
      };
    };
    const seen: Record<string, ReturnType<typeof snap>> = {};
    Object.assign(globalThis, { seen });
    globalThis.document.addEventListener("DOMContentLoaded", () => {
      seen.contentLoaded = snap();
    });
    globalThis.document.addEventListener("astro:page-load", () => {
      seen.firstPageLoad ??= snap();
    });
    globalThis.document.addEventListener("astro:after-swap", () => {
      queueMicrotask(() => {
        seen.afterSwap = snap();
      });
    });
  });
  await gotoReady(page);
  const expected = {
    accent: "rowan",
    motion: "reduce",
    button: "#a62b52",
    fontSize: "18px",
  };
  const read = () =>
    page.evaluate(
      () => (globalThis as unknown as { seen: Record<string, unknown> }).seen
    );
  const hard = await read();
  expect(hard.contentLoaded).toEqual(expected);
  expect(hard.firstPageLoad).toEqual(expected);
  await shell(page)
    .icons.getByRole("link", { name: "Now", exact: true })
    .click();
  await expect(page).toHaveURL(/\/now$/);
  expect((await read()).afterSwap).toEqual(expected);
});

test("storage that throws never blocks rendering", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await gotoReady(page);
  expect(await accentButton(page)).toBe("#3a7227");
  await expect(page.locator("main")).toBeVisible();
});

test("choosing Rowan survives a reload and a soft navigation", async ({
  page,
}) => {
  await gotoReady(page);
  const html = page.locator("html");
  const settings = await openFromMenu(page, "Settings");
  await settings.getByRole("radio", { name: "Rowan" }).check();
  await expect(html).toHaveAttribute("data-accent", "rowan");
  expect(await accentButton(page)).toBe("#a62b52");
  await page.reload();
  await expect(html).toHaveAttribute("data-accent", "rowan");
  expect(await accentButton(page)).toBe("#a62b52");
  await shell(page)
    .icons.getByRole("link", { name: "Now", exact: true })
    .click();
  await expect(page).toHaveURL(/\/now$/);
  await expect(html).toHaveAttribute("data-accent", "rowan");
  expect(await accentButton(page)).toBe("#a62b52");
});

test("the five accent options fit the Settings window without sideways scroll and keep 44px targets on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoReady(page);
  const settings = await openFromMenu(page, "Settings");
  const options = settings.locator(".setting-options").first();
  await expect(options.getByRole("radio")).toHaveCount(5);
  await expect(options.getByRole("radio").first()).toBeChecked();
  const fits = await page.evaluate(
    () =>
      globalThis.document.documentElement.scrollWidth <=
      globalThis.document.documentElement.clientWidth
  );
  expect(fits).toBe(true);
  for (const label of await options.locator("label").all()) {
    const box = (await label.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test("blocked storage never stops the page from rendering", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.goto("/?view=desktop");
  await expect(page.getByRole("main")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Timothy Brits", exact: true })
  ).toBeVisible();
  await shell(page).menuButton.click();
  await shell(page)
    .menu.getByRole("button", { name: /^Settings/ })
    .click();
  const settings = page.getByRole("region", { name: "Settings", exact: true });
  await expect(settings.locator("[data-settings]")).toHaveAttribute(
    "data-ready",
    "true"
  );
  await settings.getByRole("radio", { name: "Clay" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "clay");
});

test("the Settings sound control and the panel toggle stay in step", async ({
  page,
}) => {
  await gotoReady(page);
  const toggle = page.locator("[data-sound-toggle]");
  await expect(toggle).toBeVisible();
  const settings = await openFromMenu(page, "Settings");
  const box = settings.getByRole("checkbox", { name: "Play interface sounds" });
  await expect(box).not.toBeChecked();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await box.check();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(() => localStorage.getItem("timothybrits-sound"))
  ).toBe("on");
  await toggle.click();
  await expect(box).not.toBeChecked();
  await toggle.click();
  await expect(box).toBeChecked();
});

test("every accent keeps the page and the open Menu free of axe violations", async ({
  page,
}) => {
  await gotoReady(page);
  const settings = await openFromMenu(page, "Settings");
  for (const accent of ["Clay", "Heather", "Rain", "Rowan", "Fern"]) {
    await settings.getByRole("radio", { name: accent }).check();
    await expect(page.locator("html")).toHaveAttribute(
      "data-accent",
      accent.toLowerCase()
    );
    const button = settings.getByRole("button", { name: "Reset appearance" });
    await expect(button).toBeVisible();
    const buttonColour = await button.evaluate(
      (item) => getComputedStyle(item).backgroundColor
    );
    expect(buttonColour).not.toBe("rgba(0, 0, 0, 0)");
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
    await shell(page).menuButton.click();
    await expect(shell(page).menu).toBeVisible();
    const withMenu = await new AxeBuilder({ page })
      .withTags(AXE_TAGS)
      .analyze();
    expect(withMenu.violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(shell(page).menu).toBeHidden();
  }
});

test("Larger text makes no horizontal overflow at 320px", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("timothybrits-text-size", "larger");
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page);
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");
  expect(await overflowReport(page)).toEqual({
    scrollWidthFits: true,
    outside: [],
  });
  for (const name of ["Settings", "System Monitor", "About Petrichor"]) {
    await openFromMenu(page, name);
    expect(await overflowReport(page)).toEqual({
      scrollWidthFits: true,
      outside: [],
    });
  }
});

test("phone Settings use 44px targets and fill the screen above the panel", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await gotoReady(page);
  const settings = await openFromMenu(page, "Settings");
  const targets = await settings
    .locator(".setting-option, .app-button, .setting-link")
    .evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().height))
    );
  expect(targets.length).toBeGreaterThan(8);
  expect(Math.min(...targets)).toBeGreaterThanOrEqual(44);
  expect(await overflowReport(page)).toEqual({
    scrollWidthFits: true,
    outside: [],
  });
  await context.close();
});

test("System Monitor reports real facts and ticks only while open", async ({
  page,
}) => {
  await page.clock.install();
  await gotoReady(page);
  const monitor = await openFromMenu(page, "System Monitor");
  const uptime = monitor.locator("[data-monitor-uptime]");
  await expect(uptime).toHaveText(/^\d+ s$|^\d+ min \d+ s$/);
  await expect(monitor.locator("[data-monitor-view]")).toHaveText("Desktop");
  await expect(monitor.locator("[data-monitor-page-language]")).toHaveText(
    "en-ZA"
  );
  const size = await page.evaluate(
    () => `${globalThis.innerWidth} by ${globalThis.innerHeight} px`
  );
  await expect(monitor.locator("[data-monitor-viewport]")).toHaveText(size);
  const before = await uptime.textContent();
  await page.clock.runFor(5000);
  await expect(uptime).not.toHaveText(before ?? "");

  await monitor.getByRole("button", { name: "Close System Monitor" }).click();
  await page.clock.runFor(5000);
  await openFromMenu(page, "System Monitor");
  const reopened = await uptime.textContent();
  await page.clock.runFor(3000);
  await expect(uptime).not.toHaveText(reopened ?? "");
});

test("System Monitor shows a static value under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await gotoReady(page);
  const monitor = await openFromMenu(page, "System Monitor");
  const uptime = monitor.locator("[data-monitor-uptime]");
  await expect(uptime).toHaveText(/^\d+ s$|^\d+ min \d+ s$/);
  const before = await uptime.textContent();
  await page.clock.runFor(10_000);
  await expect(uptime).toHaveText(before ?? "");
});

test("System Monitor draws posts per year with a text equivalent", async ({
  page,
}) => {
  await gotoReady(page);
  const monitor = await openFromMenu(page, "System Monitor");
  const rows = monitor.locator(".bars li");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(rows.first().locator(".bar-count")).toHaveText(/^\d+ posts?$/);
  await expect(rows.first().locator(".bar-track")).toHaveAttribute(
    "aria-hidden",
    "true"
  );
});

test("Malak has her own window under Personal and the Projects window holds only open source", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoReady(page);
  const malak = page.locator("#window-malak");
  const projects = page.locator("#window-projects");
  await expect(
    malak.getByRole("heading", { name: "Malak", exact: true })
  ).toBeVisible();
  const link = malak.getByRole("link", {
    name: "Help Malak continue her studies and support her family",
  });
  await expect(link).toHaveAttribute(
    "href",
    "https://chuffed.org/project/146999-help-me-learn-and-save-my-family"
  );
  const boxes = await page.evaluate(() => {
    const rect = (id: string) =>
      globalThis.document.querySelector(id)!.getBoundingClientRect();
    return {
      malak: rect("#window-malak"),
      personal: rect("#window-personal"),
      projects: rect("#window-projects"),
    };
  });
  expect(Math.round(boxes.malak.left)).toBe(Math.round(boxes.personal.left));
  expect(boxes.malak.top).toBeGreaterThanOrEqual(boxes.personal.bottom);
  expect(boxes.projects.right).toBeLessThanOrEqual(boxes.malak.left);
  await expect(projects.getByText("Malak")).toHaveCount(0);
  await expect(projects.getByText("Software", { exact: true })).toBeVisible();
  await expect(
    projects.getByRole("heading", { name: "Open source", exact: true })
  ).toBeVisible();
  await expect(
    projects.getByRole("heading", { name: "MapCairn", exact: true })
  ).toBeVisible();
  await expect(
    projects.getByRole("link", { name: "Open MapCairn", exact: true })
  ).toBeVisible();
  await expect(
    projects.getByRole("link", { name: "Source", exact: true })
  ).toBeVisible();

  await shell(page)
    .icons.getByRole("link", { name: "Malak", exact: true })
    .click();
  await expect(malak).toBeFocused();
  await malak.getByRole("button", { name: "Close Malak", exact: true }).click();
  await expect(malak).toBeHidden();
  await expect(
    shell(page).icons.getByRole("link", { name: "Malak", exact: true })
  ).toBeFocused();
});

test("Malak stacks under Personal on a phone and works without JavaScript", async ({
  browser,
  baseURL,
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page);
  const order = await page.evaluate(() =>
    ["#window-projects", "#window-personal", "#window-malak"].map(
      (id) => globalThis.document.querySelector(id)!.getBoundingClientRect().top
    )
  );
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);

  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
  });
  const plain = await context.newPage();
  await plain.goto("/");
  await expect(
    plain.getByRole("heading", { name: "Malak", exact: true })
  ).toBeVisible();
  await expect(
    plain.getByRole("link", {
      name: "Help Malak continue her studies and support her family",
    })
  ).toBeVisible();
  await expect(
    plain.getByRole("link", { name: "Open MapCairn", exact: true })
  ).toBeVisible();
  await context.close();
});
