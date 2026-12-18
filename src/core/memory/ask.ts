/**
 * The pure parts of "Ask": mixing two rankings, and keeping the AI honest.
 * No database or network here, so it's easy to test.
 */

/** Notes the AI may read, with the date each was saved. */
export interface AskNote {
  id: string;
  text: string;
  savedOn: string;
}

export interface NotesAnswer {
  /** Null when the notes don't answer the question. */
  answer: string | null;
  /** The notes the answer came from. */
  noteIds: string[];
}

/** Standard reciprocal rank fusion: being near the top of either list counts. */
const FUSION_K = 60;

/**
 * Merges word matches and meaning matches into one list. Word matches win a
 * tie, because a note that shares the user's exact words is rarely wrong.
 */
export function fuseRankings(
  byWords: string[],
  byMeaning: string[],
  limit: number,
): string[] {
  const scores = new Map<string, number>();
  const add = (ids: string[], weight: number) =>
    ids.forEach((id, rank) =>
      scores.set(id, (scores.get(id) ?? 0) + weight / (FUSION_K + rank + 1)),
    );
  add(byWords, 1.01);
  add(byMeaning, 1);
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}

const MAX_ANSWER_LENGTH = 400;

/**
 * An answer counts only if it names notes we actually gave the AI. Anything
 * else is dropped, so it can never answer from what it imagined.
 */
export function groundAnswer(
  result: NotesAnswer,
  given: AskNote[],
): NotesAnswer {
  const givenIds = new Set(given.map((note) => note.id));
  const noteIds = [...new Set(result.noteIds)].filter((id) => givenIds.has(id));
  const answer = result.answer?.trim();
  if (!answer || noteIds.length === 0) return { answer: null, noteIds: [] };
  return { answer: answer.slice(0, MAX_ANSWER_LENGTH), noteIds };
}

/** The text a note is searched by. Kept the same for saving and asking. */
export function forSearch(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 1000);
}
