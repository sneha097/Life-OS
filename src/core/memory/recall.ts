import {
  findDatePhrase,
  type IsoDate,
  resolveDatePhrase,
  resolveDuePhrase,
} from "@/core/dates";
import { parseBillDate } from "@/core/bills/read-bill-text";

export interface Memory {
  id: string;
  text: string;
  /** The user's date when they wrote it. */
  savedOn: IsoDate;
  /** Set when the note is a photo with this caption. */
  photoId?: string | null;
}

const STOP_WORDS = new Set(
  (
    "a an the my mine me i we our you your is are was were be it its this that of for to in on at from with and or " +
    "what where when which who whose whom how why did do does have has had can could find search show tell get give " +
    "remember note number no please about again there s t m " +
    "mera meri mere maine mujhe kya kab kahan kaha kaun kis ka ki ke ko se hai hain tha thi the ne par pe batao"
  ).split(" "),
);

/** Different ways people write the same thing. */
const SAME_WORD: Record<string, string> = {
  "wi-fi": "wifi",
  bday: "birthday",
  birthdate: "birthday",
  dob: "birthday",
  doctor: "dr",
  car: "parked",
  gaadi: "parked",
  mobile: "phone",
  resto: "restaurant",
  cafe: "restaurant",
};

/** The words worth searching for: "Where did I park my car?" becomes ["park"]. */
export function searchWords(question: string): string[] {
  const date = findDatePhrase(question);
  const rest = date
    ? `${question.slice(0, date.start)} ${question.slice(date.end)}`
    : question;
  return [...new Set(wordsOf(rest).filter((word) => !STOP_WORDS.has(word)))];
}

/** Every spelling of those words, for a quick first search in the database. */
export function searchTerms(question: string): string[] {
  const words = searchWords(question);
  const spellings = Object.entries(SAME_WORD)
    .filter(([, meaning]) => words.includes(stem(meaning)))
    .map(([spelling]) => spelling);
  return [...words, ...spellings];
}

/**
 * Finds what the user is asking about, best match first. When two things match
 * equally, the newer one wins: you want to know where you parked today.
 */
export function recall<T extends Memory>(
  question: string,
  memories: T[],
  today: IsoDate,
  limit = 3,
): T[] {
  const wanted = searchWords(question);
  const phrase = findDatePhrase(question)?.text;
  const wantedDates = phrase ? possibleDates(phrase, today) : [];
  if (wanted.length === 0 && wantedDates.length === 0) return [];

  const scored = memories.flatMap((memory, index) => {
    const words = wordsOf(memory.text);
    const found = wanted.filter((word) =>
      words.some((candidate) => isSameWord(word, candidate)),
    ).length;
    const matchesDate =
      wantedDates.length > 0 &&
      datesIn(memory).some((date) => wantedDates.includes(date));

    const wordScore = wanted.length > 0 ? found / wanted.length : 0;
    const isMatch = wanted.length > 0 ? wordScore >= 0.5 : matchesDate;
    return isMatch
      ? [{ memory, index, score: wordScore + (matchesDate ? 1 : 0) }]
      : [];
  });

  const best = Math.max(0, ...scored.map(({ score }) => score));
  return scored
    .filter(({ score }) => score >= best - 0.25)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.memory.savedOn.localeCompare(a.memory.savedOn) ||
        b.index - a.index,
    )
    .slice(0, limit)
    .map(({ memory }) => memory);
}

/** Birthdays come back every year. Other dates happen once. */
const EVERY_YEAR = /(?<!\p{L})(?:birthday|bday|anniversary)(?!\p{L})/iu;

/** True when a note is about this day: a trip, an appointment, a birthday. */
export function isAbout(memory: Memory, day: IsoDate): boolean {
  if (memory.savedOn >= day) return false; // it was only just written
  const dates = datesIn(memory);
  return EVERY_YEAR.test(memory.text)
    ? dates.some((date) => date.slice(5) === day.slice(5))
    : dates.includes(day);
}

/** "PNR 4521890765" has something worth copying: "4521890765". */
export function findCopyable(text: string): string | null {
  const codes =
    text.match(
      /(?<![\p{L}\p{N}])(?=[\p{L}\p{N}-]*\d)[\p{L}\p{N}-]{6,}(?![\p{L}\p{N}])/gu,
    ) ?? [];
  return codes.find((code) => !findDatePhrase(code)) ?? null;
}

function wordsOf(text: string): string[] {
  const words =
    text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu) ?? [];
  return words.map((word) => stem(SAME_WORD[word] ?? word));
}

/** "parked" and "parking" both become "park". */
function stem(word: string): string {
  return word.length > 4 ? word.replace(/(?:ing|ed|es|s)$/, "") : word;
}

function isSameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short);
}

/** "Friday" in a note might be last Friday or the next one, so keep both. */
function possibleDates(phrase: string, from: IsoDate): IsoDate[] {
  return [
    resolveDatePhrase(phrase, from),
    resolveDuePhrase(phrase, from),
  ].flatMap((result) => (result.status === "resolved" ? [result.date] : []));
}

function datesIn({ text, savedOn }: Memory): IsoDate[] {
  const phrase = findDatePhrase(text)?.text;
  // Train and flight SMS use short dates, such as DOJ:20-12-26.
  const short = /\d{1,2}[/-]\d{1,2}[/-]\d{2}(?!\d)/.exec(text)?.[0];
  const shortDate = short ? parseBillDate(short, savedOn) : null;
  return [
    ...(phrase ? possibleDates(phrase, savedOn) : []),
    ...(shortDate ? [shortDate] : []),
  ];
}
