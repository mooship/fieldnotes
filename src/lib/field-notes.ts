/**
One-line jokes for the home page. Each one has to read cleanly to someone who
has never played the games or met the in-jokes, and stay short enough to fit
the two lines the home page reserves for it at 320px.
*/
export const FIELD_NOTES: readonly string[] = [
  "Every map is wrong. The useful ones say how.",
  "Latitude first, except in GeoJSON, which has opinions.",
  "The antimeridian is where polygons go to embarrass themselves.",
  "Every flat map is a polite lie about a sphere.",
  "October in Pretoria: petals on the car, petals on the keyboard.",
  "Load shedding taught me to commit early and push often.",
  "Every date bug is a time zone bug wearing a hat.",
  "A linter is a colleague who reads every line and never sighs.",
  "Reading the changelog before upgrading is a personality trait.",
  "A lockfile is a promise that Tuesday will look like Monday.",
  "My dog has seen the code and remains unimpressed.",
  "Lekker is a perfectly good code review comment.",
  "On a Mercator map, Greenland rivals Africa. It does not.",
  "Here be dragons was the original risk register.",
  "A map with no scale bar is just a drawing with confidence.",
  "Generalisation: the cartographer's word for leaving things out.",
  "The shortest route between two points is rarely the road.",
  "Contour lines never cross. Polygons could learn from them.",
  "North is only up by habit. Medieval maps put east on top.",
  "The equator is the only line nobody had to argue about.",
  "The prime meridian was decided by vote. France abstained.",
  "Null Island is where every failed geocode ends up.",
  "Everest is named after a man who never saw it.",
  "Britain's coastline gets longer the smaller your ruler.",
  "Point Nemo is sometimes closer to the ISS than to land.",
  "South Africa's map has a Lesotho-shaped hole in it.",
  "The Earth is not a sphere. It is a lumpy geoid.",
  "EPSG:3857 is the projection everyone uses and nobody loves.",
  "Four colours colour any map. A computer had to prove it.",
  "Alaska is the westernmost and easternmost US state.",
  "The date line zigzags so Kiribati can share a day.",
  "The metre began as a ten-millionth of pole to equator.",
  "Don't panic. Check the logs.",
  "The answer is 42. The question is still in code review.",
  "Make it so, said Picard. He did not have to estimate it.",
  "I've seen things you wouldn't believe. Mostly legacy code.",
  "Do or do not. There is no try, only catch.",
  "One does not simply deploy on a Friday.",
  "The spice must flow. So must the deploy pipeline.",
  "Sul sul, world.",
  "Construction complete. Tests pending.",
  "The cake is a lie, and so is the estimate.",
  "Seize the means of production. Start with the CI server.",
  "Workers of the world, unite. Please review my pull request.",
  "A spectre is haunting the repo: the unreviewed pull request.",
  "Open source is the commons with a CONTRIBUTING.md.",
  "Put three communists in a room and you get four factions.",
  "Thesis, antithesis, merge conflict.",
  "The state will wither away as soon as the backlog is clear.",
  "Fully automated luxury communism starts with a good cron job.",
  "Seize the memes of production.",
  "The People's Front of Judea hates the Judean People's Front.",
  "I will fix it just now. Anyone local knows how long that is.",
  "Robots here are traffic lights, and they go down with Eskom.",
  "Eish is a complete incident report.",
  "Nothing is certain except taxes and the SARS eFiling timeout.",
  "Taxi hand signals are a better API than most I have integrated.",
  "Howzit is the SYN. Lekker is the ACK.",
  "Some potholes have been there long enough to be on the map.",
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
