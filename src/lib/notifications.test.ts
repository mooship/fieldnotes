import { describe, expect, it } from "vitest";
import {
  badgeText,
  markSeen,
  parsePosts,
  parseSeen,
  SEEN_KEY,
  serialiseSeen,
  slugFromPath,
  unseenPosts,
} from "./notifications";

const post = (slug: string) => ({
  slug,
  title: `Title ${slug}`,
  date: "1 Jan 2026",
});
const posts = ["e", "d", "c", "b", "a"].map(post);

describe("parseSeen", () => {
  it("reads a list of slugs", () => {
    expect(SEEN_KEY).toBe("timothybrits-seen-posts");
    expect(parseSeen('["a","b"]')).toEqual(["a", "b"]);
    expect(parseSeen("[]")).toEqual([]);
  });

  it("gives nothing for a missing, broken or wrongly shaped value", () => {
    expect(parseSeen(null)).toBeNull();
    expect(parseSeen("")).toBeNull();
    expect(parseSeen("{not json")).toBeNull();
    expect(parseSeen('{"a":1}')).toBeNull();
    expect(parseSeen('["a",2]')).toBeNull();
    expect(parseSeen("null")).toBeNull();
  });
});

describe("parsePosts", () => {
  it("keeps well-formed posts, at most five", () => {
    const many = [...posts, post("z")];
    expect(parsePosts(JSON.stringify(many))).toEqual(posts);
  });

  it("drops entries without a slug, title and date", () => {
    const raw = JSON.stringify([post("a"), { slug: "x" }, null, "text", 4]);
    expect(parsePosts(raw)).toEqual([post("a")]);
  });

  it("gives an empty list for nothing or nonsense", () => {
    expect(parsePosts(undefined)).toEqual([]);
    expect(parsePosts("nope")).toEqual([]);
    expect(parsePosts('{"a":1}')).toEqual([]);
  });
});

describe("unseenPosts", () => {
  it("shows only the newest post on a first visit", () => {
    expect(unseenPosts(posts, null)).toEqual([posts[0]]);
    expect(unseenPosts([], null)).toEqual([]);
  });

  it("shows every post not yet seen, newest first", () => {
    expect(unseenPosts(posts, ["a", "b"]).map((p) => p.slug)).toEqual([
      "e",
      "d",
      "c",
    ]);
    expect(unseenPosts(posts, ["a", "b", "c", "d", "e"])).toEqual([]);
    expect(unseenPosts(posts, [])).toHaveLength(5);
  });
});

describe("markSeen", () => {
  it("adds slugs and keeps only posts still in the list", () => {
    expect(markSeen(["a", "gone"], ["c"], posts).sort()).toEqual(["a", "c"]);
  });

  it("treats a first visit as having seen everything older", () => {
    expect(markSeen(null, ["e"], posts).sort()).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
  });

  it("does not repeat a slug", () => {
    expect(markSeen(["a"], ["a"], posts)).toEqual(["a"]);
  });
});

describe("slugFromPath", () => {
  it("reads the slug from a post path, with or without a slash", () => {
    expect(slugFromPath("/blog/turning-28")).toBe("turning-28");
    expect(slugFromPath("/blog/turning-28/")).toBe("turning-28");
  });

  it("gives nothing for any other path", () => {
    expect(slugFromPath("/blog")).toBeUndefined();
    expect(slugFromPath("/blog/")).toBeUndefined();
    expect(slugFromPath("/blog/tags/x")).toBeUndefined();
    expect(slugFromPath("/now")).toBeUndefined();
  });
});

describe("serialiseSeen", () => {
  it("writes the list back as JSON", () => {
    expect(serialiseSeen(["a", "b"])).toBe('["a","b"]');
  });
});

describe("badgeText", () => {
  it("is empty for none, singular for one, plural after", () => {
    expect(badgeText(0)).toBe("");
    expect(badgeText(1)).toBe("1 update");
    expect(badgeText(3)).toBe("3 updates");
  });
});
