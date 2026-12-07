import { beforeEach, describe, expect, it } from "vitest";
import {
  advanceSequence,
  incrementSessionCount,
  isTypingTarget,
  pickMessage,
} from "./easter-eggs";

beforeEach(() => {
  sessionStorage.clear();
});

describe("incrementSessionCount", () => {
  it("starts at 1 for a key with no stored count", () => {
    expect(incrementSessionCount("test-key")).toBe(1);
  });

  it("increments on each call for the same key", () => {
    incrementSessionCount("test-key");
    incrementSessionCount("test-key");
    expect(incrementSessionCount("test-key")).toBe(3);
  });

  it("tracks separate counts per key", () => {
    incrementSessionCount("a");
    incrementSessionCount("a");
    incrementSessionCount("b");
    expect(incrementSessionCount("a")).toBe(3);
    expect(incrementSessionCount("b")).toBe(2);
  });

  it("persists the count in sessionStorage", () => {
    incrementSessionCount("test-key");
    expect(sessionStorage.getItem("test-key")).toBe("1");
  });
});

describe("pickMessage", () => {
  const messages = ["a", "b", "c"];

  it("returns the message for each visit in turn", () => {
    expect(pickMessage(1, messages)).toBe("a");
    expect(pickMessage(2, messages)).toBe("b");
    expect(pickMessage(3, messages)).toBe("c");
  });

  it("keeps returning the last message past the end", () => {
    expect(pickMessage(9, messages)).toBe("c");
  });

  it("treats a visit below 1 as the first", () => {
    expect(pickMessage(0, messages)).toBe("a");
  });
});

describe("advanceSequence", () => {
  const target = ["s", "u", "s"];

  it("advances on the next expected key, ignoring case", () => {
    expect(advanceSequence(0, "S", target)).toBe(1);
    expect(advanceSequence(1, "u", target)).toBe(2);
    expect(advanceSequence(2, "s", target)).toBe(3);
  });

  it("restarts at 1 when a wrong key is the first of the target", () => {
    expect(advanceSequence(1, "s", target)).toBe(1);
  });

  it("drops to 0 on any other key", () => {
    expect(advanceSequence(2, "x", target)).toBe(0);
  });

  it("leaves progress alone for a bare Shift", () => {
    expect(advanceSequence(2, "Shift", target)).toBe(2);
  });
});

describe("isTypingTarget", () => {
  it("is true for form fields and editable content", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    );
  });

  it("is false for other elements and for no target", () => {
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget({})).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
