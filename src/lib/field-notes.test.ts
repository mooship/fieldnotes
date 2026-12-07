import { describe, expect, it } from "vitest";
import {
  FIELD_NOTE_MAX_LENGTH,
  FIELD_NOTES,
  type NoteStorage,
  nextFieldNote,
} from "./field-notes";

function fakeStorage(initial?: string): NoteStorage & { value: string | null } {
  const store = {
    value: initial ?? null,
    getItem: () => store.value,
    setItem: (_key: string, value: string) => {
      store.value = value;
    },
  };
  return store;
}

describe("FIELD_NOTES", () => {
  it("has enough notes to feel random", () => {
    expect(FIELD_NOTES.length).toBeGreaterThanOrEqual(20);
  });

  it("has no duplicates", () => {
    expect(new Set(FIELD_NOTES).size).toBe(FIELD_NOTES.length);
  });

  it("keeps every note short enough for two lines on a phone", () => {
    for (const note of FIELD_NOTES) {
      expect(note.length).toBeLessThanOrEqual(FIELD_NOTE_MAX_LENGTH);
    }
  });

  it("uses no dashes, and ends every note with a full stop", () => {
    for (const note of FIELD_NOTES) {
      expect(note).not.toMatch(/[–—]|--/);
      expect(note).toMatch(/\.$/);
    }
  });
});

describe("nextFieldNote", () => {
  it("picks by the random value on a first visit", () => {
    expect(nextFieldNote(() => 0, fakeStorage())).toBe(FIELD_NOTES[0]);
    expect(nextFieldNote(() => 0.999, fakeStorage())).toBe(
      FIELD_NOTES[FIELD_NOTES.length - 1]
    );
  });

  it("remembers the note it showed", () => {
    const storage = fakeStorage();
    nextFieldNote(() => 0.5, storage);
    expect(storage.value).toBe(String(Math.floor(0.5 * FIELD_NOTES.length)));
  });

  it("never repeats the last note, wherever the random value lands", () => {
    for (let last = 0; last < FIELD_NOTES.length; last++) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
        const note = nextFieldNote(() => r, fakeStorage(String(last)));
        expect(note).not.toBe(FIELD_NOTES[last]);
      }
    }
  });

  it("can still reach every other note", () => {
    const last = 3;
    const seen = new Set<string>();
    for (let i = 0; i < FIELD_NOTES.length - 1; i++) {
      const r = (i + 0.5) / (FIELD_NOTES.length - 1);
      seen.add(nextFieldNote(() => r, fakeStorage(String(last))));
    }
    expect(seen.size).toBe(FIELD_NOTES.length - 1);
  });

  it("ignores a stored value that is not a note index", () => {
    for (const junk of ["", "abc", "-1", "1.5", String(FIELD_NOTES.length)]) {
      expect(nextFieldNote(() => 0, fakeStorage(junk))).toBe(FIELD_NOTES[0]);
    }
  });
});
