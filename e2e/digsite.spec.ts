import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  type Board,
  createBoard,
  dig,
  neighboursOf,
  rockSites,
  seededRandom,
  sizeById,
} from "../src/lib/digsite";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const RANDOM = 0.25;
const FIRST = 27;

/** The game seeds itself from one Math.random() call at the first dig. */
async function fixRandom(page: Page) {
  await page.addInitScript((value) => {
    Math.random = () => value;
  }, RANDOM);
}

function rocksFor(size: "small" | "medium" | "large", first = FIRST) {
  return rockSites(
    sizeById(size),
    first,
    seededRandom(Math.floor(RANDOM * 2 ** 32))
  );
}

/** The same board the page builds after its first dig, from the same seed. */
function afterFirstDig() {
  const model = createBoard(sizeById("small"));
  dig(model, FIRST, seededRandom(Math.floor(RANDOM * 2 ** 32)));
  return model;
}

/** A dug number that still has a safe covered neighbour to open. */
function chordTarget(model: Board) {
  const target = model.cells.findIndex(
    (cell, index) =>
      cell.dug &&
      cell.count > 0 &&
      neighboursOf(model, index).some(
        (next) => !model.cells[next].dug && !model.cells[next].rock
      )
  );
  expect(target).toBeGreaterThan(-1);
  return target;
}

async function gotoReady(page: Page, path = "/?view=desktop") {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  await expect(page.locator("html")).toHaveAttribute(
    "data-desktop-ready",
    "true"
  );
  await page.evaluate(() => globalThis.document.fonts.ready);
}

async function openFromMenu(page: Page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.locator("#os-menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: /^Dig Site/ }).click();
  await expect(menu).toBeHidden();
  const win = page.getByRole("region", { name: "Dig Site", exact: true });
  await expect(win).toBeVisible();
  await expect(win.getByRole("grid")).toBeVisible();
  return win;
}

const tile = (page: Page, index: number) =>
  page.locator(`#window-digsite .dig-tile[data-index="${index}"]`);

const counter = (page: Page, name: "left" | "time") =>
  page.locator(`#window-digsite [data-dig-${name}]`);

const message = (page: Page) => page.locator("#window-digsite .dig-message");

async function digAllSafe(page: Page, rocks: number[], total: number) {
  for (let index = 0; index < total; index += 1) {
    if (
      !rocks.includes(index) &&
      (await tile(page, index).getAttribute("data-state")) === "covered"
    ) {
      await tile(page, index).click();
    }
  }
}

test("Dig Site opens from the Menu and from its desktop icon, and closes with focus restored", async ({
  page,
}) => {
  await gotoReady(page);
  const icons = page.getByRole("navigation", { name: "Desktop", exact: true });
  const win = await openFromMenu(page);
  await expect(win).toBeFocused();
  await win.getByRole("button", { name: "Close Dig Site" }).click();
  await expect(win).toBeHidden();
  const icon = icons.getByRole("button", { name: "Dig Site", exact: true });
  await expect(icon).toBeFocused();

  await icon.press("Enter");
  await expect(win).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(win).toBeHidden();
  await expect(icon).toBeFocused();
});

test("the home page ships no game code until Dig Site opens", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (/digsite/i.test(request.url()) && request.url().endsWith(".js")) {
      scripts.push(request.url());
    }
  });
  await gotoReady(page);
  expect(scripts).toEqual([]);
  await openFromMenu(page);
  await expect.poll(() => scripts.length).toBeGreaterThan(0);
});

test("Dig Site is a program window in the Games category and the terminal", async ({
  page,
}) => {
  await gotoReady(page);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.locator("#os-menu");
  await menu
    .getByRole("group", { name: "Categories" })
    .getByRole("button", { name: "Games", exact: true })
    .click();
  await expect(
    menu.locator("[data-app-item]:not([hidden]) .menu-app-name")
  ).toHaveText(["Dig Site"]);
  await page.keyboard.press("Escape");

  await page
    .getByRole("navigation", { name: "Desktop", exact: true })
    .getByRole("button", { name: "Terminal", exact: true })
    .click();
  const input = page.getByRole("textbox", { name: "Command" });
  const log = page.getByRole("log", { name: "Terminal output" });
  await expect(log).toContainText("timothybrits.co.za");
  await input.fill("ls programs");
  await input.press("Enter");
  await expect(log).toContainText("digsite");
  await input.fill("open digsite");
  await input.press("Enter");
  await expect(
    page.getByRole("region", { name: "Dig Site", exact: true })
  ).toBeVisible();
});

test("the first dig is always safe and opens an area", async ({ page }) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await expect(counter(page, "left")).toHaveText("10");
  await tile(page, FIRST).click();
  await expect(tile(page, FIRST)).toHaveAttribute("data-state", "dug");
  await expect(tile(page, FIRST)).not.toHaveAttribute("data-count", /.+/);
  await expect(tile(page, FIRST)).toHaveAccessibleName(
    "row 4, column 4, dug, no rocks nearby"
  );
  await expect(message(page)).toContainText("Dig started. 10 rocks hidden.");
  const dug = await page
    .locator('#window-digsite .dig-tile[data-state="dug"]')
    .count();
  expect(dug).toBeGreaterThan(8);
  for (const rock of rocksFor("small")) {
    await expect(tile(page, rock)).toHaveAttribute("data-state", "covered");
  }
});

test("a mouse digs with a click and flags with a right click", async ({
  page,
}) => {
  await gotoReady(page);
  const win = await openFromMenu(page);
  await expect(tile(page, 0)).toHaveAccessibleName("row 1, column 1, covered");
  await tile(page, 0).click({ button: "right" });
  await expect(tile(page, 0)).toHaveAccessibleName("row 1, column 1, flagged");
  await expect(counter(page, "left")).toHaveText("9");
  await tile(page, 0).click();
  await expect(tile(page, 0)).toHaveAttribute("data-state", "flagged");
  await tile(page, 0).click({ button: "right" });
  await expect(tile(page, 0)).toHaveAttribute("data-state", "covered");
  await expect(counter(page, "left")).toHaveText("10");
  await win.getByRole("button", { name: "New dig" }).click();
  await expect(win.locator("[data-dig-status]")).toHaveText("New dig ready");
});

test("a double click on a satisfied number digs the tiles around it", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await tile(page, FIRST).click();
  const model = afterFirstDig();
  const target = chordTarget(model);
  const around = neighboursOf(model, target);
  await expect(tile(page, target)).toHaveAttribute("data-state", "dug");
  for (const next of around.filter((index) => model.cells[index].rock)) {
    await tile(page, next).click({ button: "right" });
  }
  await tile(page, target).dblclick();
  for (const next of around.filter((index) => !model.cells[index].rock)) {
    await expect(tile(page, next)).toHaveAttribute("data-state", "dug");
  }
});

test("a single click on a number does not dig round it", async ({ page }) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await tile(page, FIRST).click();
  const model = afterFirstDig();
  const target = chordTarget(model);
  const around = neighboursOf(model, target);
  for (const next of around.filter((index) => model.cells[index].rock)) {
    await tile(page, next).click({ button: "right" });
  }
  await tile(page, target).click();
  const covered = around.find(
    (next) => !model.cells[next].dug && !model.cells[next].rock
  ) as number;
  await expect(tile(page, covered)).toHaveAttribute("data-state", "covered");
});

test("the keyboard moves a roving focus, digs, flags and starts a new dig", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  const win = await openFromMenu(page);
  await tile(page, 0).focus();
  await expect(tile(page, 0)).toHaveAttribute("tabindex", "0");
  await expect(tile(page, 1)).toHaveAttribute("tabindex", "-1");

  await page.keyboard.press("ArrowRight");
  await expect(tile(page, 1)).toBeFocused();
  await expect(tile(page, 1)).toHaveAttribute("tabindex", "0");
  await expect(tile(page, 0)).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("ArrowDown");
  await expect(tile(page, 9)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(tile(page, 8)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(tile(page, 0)).toBeFocused();
  await page.keyboard.press("End");
  await expect(tile(page, 7)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tile(page, 0)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(tile(page, 0)).toBeFocused();

  await page.keyboard.press("f");
  await expect(tile(page, 0)).toHaveAccessibleName("row 1, column 1, flagged");
  await page.keyboard.press("F");
  await expect(tile(page, 0)).toHaveAccessibleName("row 1, column 1, covered");

  await tile(page, FIRST).focus();
  await page.keyboard.press("Enter");
  await expect(tile(page, FIRST)).toHaveAttribute("data-state", "dug");
  const model = afterFirstDig();
  const covered = model.cells.findIndex((cell) => !cell.dug && !cell.rock);
  await tile(page, covered).focus();
  await page.keyboard.press("Space");
  await expect(tile(page, covered)).toHaveAttribute("data-state", "dug");

  await page.keyboard.press("n");
  await expect(win.locator("[data-dig-status]")).toHaveText("New dig ready");
  await expect(tile(page, covered)).toBeFocused();
  await expect(tile(page, FIRST)).toHaveAttribute("data-state", "covered");
  await expect(counter(page, "time")).toHaveText("0:00");
});

test("keys outside the grid are left alone", async ({ page }) => {
  await gotoReady(page);
  const win = await openFromMenu(page);
  await win.getByRole("button", { name: "Flag mode" }).focus();
  await page.keyboard.press("f");
  await page.keyboard.press("n");
  await expect(win.locator("[data-dig-status]")).toHaveText("");
  await expect(tile(page, 0)).toHaveAttribute("data-state", "covered");
});

test("a lost game shows every rock and a gentle message", async ({ page }) => {
  await fixRandom(page);
  await gotoReady(page);
  const win = await openFromMenu(page);
  await tile(page, FIRST).click();
  const rocks = rocksFor("small");
  await tile(page, rocks[0]).click();
  await expect(message(page)).toContainText("Crumble");
  await expect(win.locator("[data-dig-status]")).toContainText("Crumble");
  await expect(tile(page, rocks[0])).toHaveAttribute("data-state", "blown");
  await expect(tile(page, rocks[0])).toHaveAccessibleName(
    /rock, you dug here$/
  );
  await expect(tile(page, rocks[1])).toHaveAttribute("data-state", "rock");
  await expect(tile(page, rocks[1])).toHaveAccessibleName(/, rock$/);
  await tile(page, 0).click({ button: "right" });
  await expect(tile(page, 0)).not.toHaveAttribute("data-state", "flagged");
  await win.getByRole("button", { name: "New dig" }).click();
  await expect(tile(page, rocks[0])).toHaveAttribute("data-state", "covered");
});

test("a won game reveals fossil bones and keeps the best time across a reload", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  const win = await openFromMenu(page);
  await tile(page, FIRST).click();
  const rocks = rocksFor("small");
  await digAllSafe(page, rocks, 64);
  await expect(message(page)).toContainText("Fossils found in 0:0");
  await expect(message(page)).toContainText("A new best for Small.");
  await expect(win.locator("[data-dig-status]")).toContainText("You win.");
  await expect(tile(page, rocks[0])).toHaveAttribute("data-state", "fossil");
  await expect(tile(page, rocks[0])).toHaveAccessibleName(/fossil bone$/);
  await expect(counter(page, "left")).toHaveText("0");
  await expect(win.locator(".dig-best")).toContainText("Small 0:0");
  const stored = await page.evaluate(() =>
    globalThis.localStorage.getItem("timothybrits-digsite-best")
  );
  expect(JSON.parse(stored ?? "{}")).toEqual({ small: expect.any(Number) });

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  const again = await openFromMenu(page);
  await expect(again.locator(".dig-best")).toContainText(
    /Small \d:\d\d, Medium none yet, Large none yet/
  );
});

test("a storage failure never breaks the game", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await fixRandom(page);
  await page.goto("/?view=desktop");
  await expect(page.locator("html")).toHaveAttribute("data-view", "desktop");
  const win = await openFromMenu(page);
  await tile(page, FIRST).click();
  await expect(tile(page, FIRST)).toHaveAttribute("data-state", "dug");
  await digAllSafe(page, rocksFor("small"), 64);
  await expect(message(page)).toContainText("Fossils found");
  await expect(win.locator(".dig-best")).toContainText("Small 0:0");
});

test("the three sizes have the right tiles and rocks", async ({ page }) => {
  await gotoReady(page);
  const win = await openFromMenu(page);
  const sizes = [
    { name: "Small", tiles: 64, rocks: "10" },
    { name: "Medium", tiles: 144, rocks: "24" },
    { name: "Large", tiles: 256, rocks: "48" },
  ];
  for (const size of sizes) {
    await win.getByRole("radio", { name: new RegExp(`^${size.name}`) }).check();
    await expect(win.locator(".dig-tile")).toHaveCount(size.tiles);
    await expect(counter(page, "left")).toHaveText(size.rocks);
  }
  await expect(win.getByRole("grid")).toHaveAccessibleName(
    "Dig site, 16 by 16, 48 rocks"
  );
});

test("fine pointer tiles are at least 28px and the grid fits the window", async ({
  page,
}) => {
  await gotoReady(page);
  const win = await openFromMenu(page);
  await win.getByRole("radio", { name: /^Large/ }).check();
  const measured = await page.evaluate(() => {
    const { document } = globalThis;
    const sizes = [...document.querySelectorAll(".dig-tile")].map((item) => {
      const box = item.getBoundingClientRect();
      return Math.min(box.width, box.height);
    });
    const field = document.querySelector<HTMLElement>("[data-dig-field]")!;
    return {
      smallest: Math.min(...sizes),
      fits: field.scrollWidth <= field.clientWidth + 1,
    };
  });
  expect(measured.smallest).toBeGreaterThanOrEqual(28);
  expect(measured.fits).toBe(true);
});

test("Dig Site has no axe violations on the desktop, mid-game", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await tile(page, FIRST).click();
  await tile(page, 0).click({ button: "right" });
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
});

test("Dig Site has no axe violations once the game is lost", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await tile(page, FIRST).click();
  await tile(page, 0).click({ button: "right" });
  await tile(page, rocksFor("small")[0]).click();
  await expect(message(page)).toContainText("Crumble");
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
});

test("Dig Site has no axe violations once the game is won", async ({
  page,
}) => {
  await fixRandom(page);
  await gotoReady(page);
  await openFromMenu(page);
  await tile(page, FIRST).click();
  await digAllSafe(page, rocksFor("small"), 64);
  await expect(message(page)).toContainText("Fossils found");
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(results.violations).toEqual([]);
});

test("Larger text makes no horizontal overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoReady(page);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page
    .locator("#os-menu")
    .getByRole("button", { name: /^Settings/ })
    .click();
  const settings = page.getByRole("region", { name: "Settings", exact: true });
  await expect(settings.locator("[data-settings]")).toHaveAttribute(
    "data-ready",
    "true"
  );
  await expect(settings.getByRole("radio", { name: "Default" })).toBeChecked();
  await settings.getByRole("radio", { name: "Larger" }).check();
  await settings.getByRole("button", { name: "Close Settings" }).click();
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");
  const win = await openFromMenu(page);
  await win.getByRole("radio", { name: /^Medium/ }).check();
  const barTop = () =>
    page.evaluate(() =>
      Math.round(
        globalThis.document
          .querySelector("#window-digsite .window-bar")!
          .getBoundingClientRect().top
      )
    );
  const before = await barTop();
  const report = await page.evaluate(() => {
    const { document, innerWidth } = globalThis;
    const box = document
      .querySelector("#window-digsite")!
      .getBoundingClientRect();
    const content = document.querySelector<HTMLElement>(
      "#window-digsite .window-content"
    )!;
    content.scrollTop = content.scrollHeight;
    return {
      pageFits: document.documentElement.scrollWidth <= innerWidth,
      windowFits: box.left >= -1 && box.right <= innerWidth + 1,
      scrolled: content.scrollTop > 0,
    };
  });
  expect(report).toEqual({ pageFits: true, windowFits: true, scrolled: true });
  expect(await barTop()).toBe(before);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("tiles do not animate when they are dug", async ({ page }) => {
    await fixRandom(page);
    await gotoReady(page);
    await openFromMenu(page);
    await tile(page, FIRST).click();
    await expect(tile(page, FIRST)).toHaveCSS("animation-name", "none");
  });
});

test.describe("on a touch phone", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });

  test("tiles are at least 44px, Large is hidden and the window fills the screen", async ({
    page,
  }) => {
    await gotoReady(page);
    const win = await openFromMenu(page);
    expect(
      await page.evaluate(() => matchMedia("(pointer: coarse)").matches)
    ).toBe(true);
    await expect(win.getByRole("radio", { name: /^Large/ })).toBeHidden();
    await expect(win.getByRole("radio", { name: /^Medium/ })).toBeVisible();
    for (const name of [/^Small/, /^Medium/]) {
      await win.getByRole("radio", { name: name }).check();
      const smallest = await page.evaluate(() =>
        Math.min(
          ...[...globalThis.document.querySelectorAll(".dig-tile")].map(
            (item) => {
              const box = item.getBoundingClientRect();
              return Math.min(box.width, box.height);
            }
          )
        )
      );
      expect(smallest).toBeGreaterThanOrEqual(
        name.source.includes("Small") ? 34 : 44
      );
    }
    const layout = await page.evaluate(() => {
      const { document, innerWidth } = globalThis;
      const box = document
        .querySelector("#window-digsite")!
        .getBoundingClientRect();
      return {
        pageFits: document.documentElement.scrollWidth <= innerWidth,
        full: box.left === 0 && Math.round(box.right) === innerWidth,
      };
    });
    expect(layout).toEqual({ pageFits: true, full: true });
    await expect(win.getByText(/Best times:/)).not.toContainText("Large");
  });

  test("Flag mode lets a tap flag, and a normal tap digs", async ({ page }) => {
    await fixRandom(page);
    await gotoReady(page);
    const win = await openFromMenu(page);
    const flagMode = win.getByRole("button", { name: "Flag mode" });
    await expect(flagMode).toHaveAttribute("aria-pressed", "false");
    await flagMode.tap();
    await expect(flagMode).toHaveAttribute("aria-pressed", "true");
    await tile(page, 0).tap();
    await expect(tile(page, 0)).toHaveAccessibleName(
      "row 1, column 1, flagged"
    );
    await expect(counter(page, "left")).toHaveText("9");
    await tile(page, 0).tap();
    await expect(tile(page, 0)).toHaveAttribute("data-state", "covered");
    await flagMode.tap();
    await expect(flagMode).toHaveAttribute("aria-pressed", "false");
    await tile(page, FIRST).scrollIntoViewIfNeeded();
    await tile(page, FIRST).tap();
    await expect(tile(page, FIRST)).toHaveAttribute("data-state", "dug");
  });

  test("a long press flags a tile without digging it", async ({ page }) => {
    await gotoReady(page);
    await openFromMenu(page);
    await page.evaluate(() => {
      const calls: number[] = [];
      Object.assign(globalThis, { vibrations: calls });
      globalThis.navigator.vibrate = (pattern) => {
        calls.push(Number(pattern));
        return true;
      };
    });
    const box = (await tile(page, 0).boundingBox())!;
    const client = await page.context().newCDPSession(page);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [point],
    });
    await expect(tile(page, 0)).toHaveAccessibleName(
      "row 1, column 1, flagged"
    );
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(tile(page, 0)).toHaveAttribute("data-state", "flagged");
    expect(
      await page.evaluate(
        () => (globalThis as unknown as { vibrations: number[] }).vibrations
      )
    ).toEqual([10]);
    await tile(page, 0).tap();
    await expect(tile(page, 0)).toHaveAttribute("data-state", "flagged");
  });

  test("Dig Site has no axe violations on a phone, mid-game", async ({
    page,
  }) => {
    await fixRandom(page);
    await gotoReady(page);
    const win = await openFromMenu(page);
    await tile(page, FIRST).tap();
    await win.getByRole("radio", { name: /^Medium/ }).check();
    await win.getByRole("button", { name: "Flag mode" }).tap();
    await tile(page, 0).tap();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe("Dig Site on small touch screens", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("the toolbar stays at the top while the board scrolls", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoReady(page);
    const win = await openFromMenu(page);
    await win.getByRole("radio", { name: /^Medium/ }).check();
    const measure = () =>
      page.evaluate(() => {
        const content = globalThis.document.querySelector<HTMLElement>(
          "#window-digsite .window-content"
        )!;
        const bar =
          globalThis.document.querySelector<HTMLElement>(".dig-toolbar")!;
        return {
          top: Math.round(bar.getBoundingClientRect().top),
          contentTop: Math.round(content.getBoundingClientRect().top),
          scrollTop: content.scrollTop,
          room: content.scrollHeight - content.clientHeight,
          background: getComputedStyle(bar).backgroundColor,
        };
      });
    const before = await measure();
    expect(before.room).toBeGreaterThan(100);
    await page.evaluate(() => {
      globalThis.document.querySelector(
        "#window-digsite .window-content"
      )!.scrollTop = 150;
    });
    const after = await measure();
    expect(after.scrollTop).toBe(150);
    expect(after.top).toBe(after.contentTop);
    expect(after.background).toBe("rgb(246, 242, 234)");
    await expect(
      win.getByRole("button", { name: "Flag mode" })
    ).toBeInViewport();
  });

  test("Small fits at 320px and Medium shows a scroll cue", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await gotoReady(page);
    const win = await openFromMenu(page);
    const field = page.locator("[data-dig-field]");
    const small = await field.evaluate((item) => ({
      wide: item.scrollWidth <= item.clientWidth,
      tall: item.scrollHeight <= item.clientHeight,
      edge: item
        .querySelector(".dig-row:first-child > :last-child")!
        .getBoundingClientRect().right,
    }));
    expect(small.wide).toBe(true);
    expect(small.tall).toBe(true);
    expect(small.edge).toBeLessThanOrEqual(320);
    await win.getByRole("radio", { name: /^Medium/ }).check();
    await expect(field).toHaveClass(/can-scroll-end/);
    const tile = (await page.locator(".dig-tile").first().boundingBox())!;
    expect(tile.width).toBeGreaterThanOrEqual(44);
  });

  test("the toolbar is a single row in landscape", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await gotoReady(page);
    await openFromMenu(page);
    const bar = (await page.locator(".dig-toolbar").boundingBox())!;
    expect(bar.height).toBeLessThan(100);
    await expect(
      page.getByRole("button", { name: "Flag mode" })
    ).toBeInViewport();
  });
});

test("Flag mode outlines the board edge, not the whole field", async ({
  page,
}) => {
  await gotoReady(page);
  const win = await openFromMenu(page);
  await win.getByRole("button", { name: "Flag mode" }).click();
  const outlines = await page.evaluate(() => [
    getComputedStyle(globalThis.document.querySelector(".dig-field")!)
      .outlineStyle,
    getComputedStyle(globalThis.document.querySelector(".dig-grid")!)
      .outlineStyle,
  ]);
  expect(outlines).toEqual(["none", "solid"]);
});
