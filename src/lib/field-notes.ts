/**
One-line jokes for the home page. Each one has to read cleanly to someone who
has never played the games or met the in-jokes, and stay short enough to fit
the two lines the home page reserves for it at 320px.
*/
export const FIELD_NOTES: readonly string[] = [
  "Every map is wrong. The useful ones say how.",
  "Latitude first, except in GeoJSON, which has opinions.",
  "A benchmark is the one mark on the sheet that stays put.",
  "The antimeridian is where polygons go to embarrass themselves.",
  "Every flat map is a polite lie about a sphere.",
  "Magnetic north keeps moving and has never given notice.",
  "October in Pretoria: petals on the car, petals on the keyboard.",
  "Load shedding taught me to commit early and push often.",
  "Two hard problems: naming, caching and off-by-one errors.",
  "The best feature is the one I talked myself out of.",
  "Every date bug is a time zone bug wearing a hat.",
  "Alt text takes ten seconds. Apologising takes longer.",
  "A linter is a colleague who reads every line and never sighs.",
  "Reading the changelog before upgrading is a personality trait.",
  "A lockfile is a promise that Tuesday will look like Monday.",
  "Economy first, army second. It works for software too.",
  "Just one more commit, I said, at eleven at night.",
  "My dog has seen the code and remains unimpressed.",
  "Lekker is a perfectly good code review comment.",
  "Measure twice, cut once, and write down the margin of error.",
  "The map is never finished. Neither is the changelog.",
  "On a Mercator map, Greenland rivals Africa. It does not.",
  "Here be dragons was the original risk register.",
  "A map with no scale bar is just a drawing with confidence.",
  "Generalisation is cartography for leaving things out.",
  "The shortest route between two points is rarely the road.",
  "Contour lines never cross. Polygons could learn from them.",
  "North is only up by habit. Medieval maps put east on top.",
  "The equator is the only line nobody had to argue about.",
  "The prime meridian was decided by vote. France abstained.",
  "Don't panic. Check the logs.",
  "The answer is 42. The question is still in code review.",
  "Make it so, said Picard. He did not have to estimate it.",
  "I've seen things you wouldn't believe. Mostly legacy code.",
  "Do or do not. There is no try, only catch.",
  "One does not simply deploy on a Friday.",
  "The spice must flow. So must the deploy pipeline.",
  "Sul sul, world.",
  "You have died. Restore from backup.",
  "Construction complete. Tests pending.",
  "The cake is a lie, and so is the estimate.",
  "Resistance is futile. So is arguing with the linter.",
  "You must construct additional pylons. And tests.",
];

/** The longest a note may be before it risks a third line on a phone. */
export const FIELD_NOTE_MAX_LENGTH = 64;

/** The part of `sessionStorage` that this module needs. */
export interface NoteStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_KEY = "timothybrits:field-note";

/**
Picks a note at random, never the one shown last in this browser session.
`random` returns a number in [0, 1) so a test can choose the outcome.
*/
export function nextFieldNote(
  random: () => number,
  storage: NoteStorage
): string {
  const count = FIELD_NOTES.length;
  const raw = storage.getItem(STORAGE_KEY);
  const stored = raw !== null && /^\d+$/.test(raw) ? Number(raw) : -1;
  const last = stored < count ? stored : -1;
  const draw = Math.floor(random() * (last === -1 ? count : count - 1));
  const index = last !== -1 && draw >= last ? draw + 1 : draw;
  storage.setItem(STORAGE_KEY, String(index));
  return FIELD_NOTES[index];
}
