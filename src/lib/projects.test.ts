import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProjects, projectSlug } from "./projects";

const sample = `## Open source

<ul>
  <li>
    <a href="https://example.org/map">Map Cairn</a>
    <p class="project-desc">
      A toolkit for maps: tokens and layers. Second sentence here.
      <a href="https://example.org/source">Source</a>.
    </p>
  </li>
  <li>
    <a href="javascript:alert(1)">Bad</a>
  </li>
  <li>
    <a href="http://example.org/plain">Insecure</a>
  </li>
  <li>
    <a href="https://example.org/bare">Bare</a>
  </li>
  <li>no link here</li>
</ul>`;

describe("projectSlug", () => {
  it("lower-cases and joins words with dashes", () => {
    expect(projectSlug("Map Cairn")).toBe("map-cairn");
    expect(projectSlug("  --Odd__Name!  ")).toBe("odd-name");
  });
});

describe("parseProjects", () => {
  it("reads the first https link and the first sentence of each item", () => {
    expect(parseProjects(sample)).toEqual([
      {
        name: "map-cairn",
        url: "https://example.org/map",
        description: "A toolkit for maps: tokens and layers.",
      },
      {
        name: "bare",
        url: "https://example.org/bare",
        description: "",
      },
    ]);
  });

  it("names a card by its heading, not by the button text", () => {
    const card = `<li class="app-card"><h3>Map Cairn</h3><p class="project-desc">A toolkit.</p><a class="app-button" href="https://example.org/map">Open Map Cairn</a></li>`;
    expect(parseProjects(card)).toEqual([
      {
        name: "map-cairn",
        url: "https://example.org/map",
        description: "A toolkit.",
      },
    ]);
  });

  it("keeps the first https link when a relative write-up link follows", () => {
    const card = `<li class="app-card"><h3>Geo</h3><p class="project-desc">A linter.</p><p class="app-actions"><a class="app-button" href="https://example.org/geo">View</a> <a href="/projects/geo">Read more</a></p></li>`;
    expect(parseProjects(card)).toEqual([
      { name: "geo", url: "https://example.org/geo", description: "A linter." },
    ]);
  });

  it("lists both real projects once, ignoring the write-up links", () => {
    const real = readFileSync("src/sections/opensource.md", "utf8");
    expect(parseProjects(real).map((project) => project.name)).toEqual([
      "mapcairn",
      "geolint",
    ]);
  });

  it("keeps a description that has no full stop", () => {
    const text = `<li><a href="https://example.org/x">X</a><p class="project-desc">No stop</p></li>`;
    expect(parseProjects(text)[0].description).toBe("No stop");
  });

  it("finds nothing in text without list items", () => {
    expect(parseProjects("plain text")).toEqual([]);
  });

  it("reads at least one project from the real section", () => {
    const real = readFileSync("src/sections/opensource.md", "utf8");
    const projects = parseProjects(real);
    expect(projects.length).toBeGreaterThan(0);
    for (const project of projects) {
      expect(project.url.startsWith("https://")).toBe(true);
      expect(project.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});
