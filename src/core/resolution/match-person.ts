export interface Person {
  id: string;
  displayName: string;
  aliases: string[];
}

export type PersonMatch =
  | { status: "found"; person: Person }
  | { status: "unknown" }
  | { status: "ambiguous"; candidates: Person[] };

/**
 * "Rahul" finds "Rahul Sharma" if he is the only Rahul. With two Rahuls, or
 * when "Rahul Sharma" might be the "Rahul" we already know, it reports the
 * candidates so the user can choose.
 */
export function matchPerson(name: string, people: Person[]): PersonMatch {
  const wanted = nameWords(name);
  const candidates = people.filter((person) =>
    allNames(person).some(
      (known) => startsWith(known, wanted) || startsWith(wanted, known),
    ),
  );

  if (candidates.length === 0) return { status: "unknown" };
  if (candidates.length > 1) return { status: "ambiguous", candidates };

  const [person] = candidates;
  const isSafe = allNames(person).some((known) => startsWith(known, wanted));
  return isSafe
    ? { status: "found", person }
    : { status: "ambiguous", candidates };
}

/** "rahul sharma" becomes "Rahul Sharma"; "McDonald" stays as typed. */
export function toDisplayName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) =>
      word === word.toLowerCase()
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word,
    )
    .join(" ");
}

function allNames(person: Person): string[][] {
  return [person.displayName, ...person.aliases].map(nameWords);
}

function nameWords(name: string): string[] {
  return name.toLowerCase().trim().split(/\s+/);
}

function startsWith(words: string[], prefix: string[]): boolean {
  return (
    prefix.length <= words.length &&
    prefix.every((word, index) => word === words[index])
  );
}
