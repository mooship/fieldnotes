import { blank, type Line, plain, seg } from "./terminal-output";

/**
Only the year is stored, and only roughly, so "about N years old" stays true
without anyone editing a number each birthday. The current year comes in from
the caller, never from a clock here.
*/
export const MICO_BIRTH_YEAR = 2019;

export function micoAge(year: number): number {
  return Math.max(0, year - MICO_BIRTH_YEAR);
}

export function ageText(year: number): string {
  const age = micoAge(year);
  if (age === 0) {
    return "less than a year old";
  }
  return `about ${age} ${age === 1 ? "year" : "years"} old`;
}

const art = (rows: string[]): Line[] => rows.map((row) => [seg(row, "art")]);

const FACE = [
  "   .--.   .--.",
  "  / .. \\_/ .. \\",
  "  \\  (o) (o)  /",
  "   '.  (__)  .'",
  "     '-.__.-'",
];

const COUCH = [
  "      .--.   .--.",
  "     / .. \\_/ .. \\",
  "     \\  (o) (o)  /",
  "      '.  (__)  .'",
  "   ______'-.__.-'______",
  "  /  ___(_/    \\_)___  \\",
  " |  |   ~ ~ couch ~ ~ |  |",
  " |__|_________________|__|",
  "   |_|             |_|",
];

const BED = [
  "      .--.   .--.      z",
  "     / .. \\_/ .. \\    z",
  "     \\  (-) (-)  /  Z",
  "      '.  (__)  .'",
  "  ______'-.____.-'_____",
  " |~~~~~~~~~~~~~~~~~~~~~|",
  " |_____________________|",
  " |_|                 |_|",
];

const PET_LINES = [
  "You pet Mico. His tail wags.",
  "He leans into it.",
  "He sighs happily.",
  "Mico would like this to carry on.",
];

const normalise = (entry: string) =>
  entry.trim().replace(/\s+/g, " ").toLowerCase();

/** How many times the visitor has asked to pet Mico, this one included. */
export function petCount(history: string[]): number {
  return Math.max(
    1,
    history.filter((entry) => normalise(entry) === "pet mico").length
  );
}

function profile(year: number): Line[] {
  return [
    ...art(FACE),
    blank(),
    [seg("Mico", "accent")],
    plain(`My dog, ${ageText(year)}.`),
    plain("A Pekingese and Maltese mix, and a rescue."),
    plain("Very chill and very loving. He loves human attention."),
    plain("He loves sitting on couches and beds."),
  ];
}

/**
The Mico easter egg. `input` is the command line already lower-cased with its
spacing collapsed; anything that is not one of Mico's words gives nothing back.
*/
export function micoCommand(
  input: string,
  history: string[],
  year: number
): Line[] | undefined {
  switch (input) {
    case "mico":
      return profile(year);
    case "pet mico":
      return [
        plain(PET_LINES[Math.min(petCount(history), PET_LINES.length) - 1]),
      ];
    case "sit":
    case "couch":
      return [
        ...art(COUCH),
        plain("Mico settles onto the couch like it was made for him."),
      ];
    case "bed":
      return [...art(BED), plain("Mico on the bed. Very comfortable.")];
    case "treat":
      return [plain("A treat for Mico. He thinks that was a very good idea.")];
    case "good boy":
      return [plain("He is. The very best, and very much loved.")];
    default:
      return undefined;
  }
}
