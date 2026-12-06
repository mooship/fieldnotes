import { describe, expect, it, vi } from "vitest";
import {
  buildTerminalIndex,
  createTextLoader,
  parseTerminalIndex,
  TERMINAL_INDEX_PATH,
} from "./terminal-index";

describe("buildTerminalIndex", () => {
  it("puts the title and date above the plain text of each post", () => {
    const index = buildTerminalIndex(
      [
        {
          slug: "hello",
          title: "Hello",
          date: "1 January 2026",
          tags: ["a", "b"],
          body: "# raw",
        },
        { slug: "bare", title: "Bare", date: "2 January 2026", body: "x" },
      ],
      (body) => `<${body}>`
    );
    expect(index).toEqual({
      posts: [
        {
          slug: "hello",
          title: "Hello",
          date: "1 January 2026",
          tags: ["a", "b"],
          text: "Hello\n1 January 2026\n\n<# raw>",
        },
        {
          slug: "bare",
          title: "Bare",
          date: "2 January 2026",
          tags: [],
          text: "Bare\n2 January 2026\n\n<x>",
        },
      ],
    });
  });
});

describe("parseTerminalIndex", () => {
  it("maps slugs to text", () => {
    expect(
      parseTerminalIndex({
        posts: [
          { slug: "a", text: "one" },
          { slug: "b", text: "two", extra: 1 },
        ],
      })
    ).toEqual({ a: "one", b: "two" });
  });

  it("rejects anything that is not the expected shape", () => {
    for (const bad of [
      undefined,
      null,
      "text",
      42,
      {},
      { posts: "no" },
      { posts: [null] },
      { posts: [{ slug: "a" }] },
      { posts: [{ slug: 1, text: "x" }] },
      { posts: [{ slug: "a", text: 1 }] },
    ]) {
      expect(parseTerminalIndex(bad)).toBeUndefined();
    }
  });
});

function reply(data: unknown, ok = true) {
  return { ok, json: () => Promise.resolve(data) };
}

const good = { posts: [{ slug: "a", text: "one" }] };

describe("createTextLoader", () => {
  it("fetches the index once and keeps it", async () => {
    const fetcher = vi.fn(() => Promise.resolve(reply(good)));
    const load = createTextLoader(fetcher);
    expect(await load()).toEqual({ a: "one" });
    expect(await load()).toEqual({ a: "one" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(TERMINAL_INDEX_PATH);
  });

  it("shares one request between callers that overlap", async () => {
    const fetcher = vi.fn(() => Promise.resolve(reply(good)));
    const load = createTextLoader(fetcher);
    const both = await Promise.all([load(), load()]);
    expect(both).toEqual([{ a: "one" }, { a: "one" }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("gives nothing for a failed request and tries again next time", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(reply({}, false))
      .mockResolvedValueOnce(reply({ nope: true }))
      .mockResolvedValue(reply(good));
    const load = createTextLoader(fetcher);
    expect(await load()).toBeUndefined();
    expect(await load()).toBeUndefined();
    expect(await load()).toBeUndefined();
    expect(await load()).toEqual({ a: "one" });
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("gives nothing when the body is not JSON", async () => {
    const load = createTextLoader(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.reject(new SyntaxError("bad")),
      })
    );
    expect(await load()).toBeUndefined();
  });
});
