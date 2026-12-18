const MULTIPLIERS: Record<string, number> = {
  k: 1_000,
  thousand: 1_000,
  hazar: 1_000,
  hazaar: 1_000,
  lakh: 100_000,
  lac: 100_000,
  crore: 10_000_000,
  cr: 10_000_000,
};

/** ₹100 crore. Anything larger is almost certainly a typo or an ID number. */
const MAX_PAISE = 100 * 10_000_000 * 100;

const AMOUNT_PATTERN = new RegExp(
  [
    String.raw`(?<![\p{L}\p{N}.,/:-])`, // not inside a word, date or time
    String.raw`(?<prefix>₹|rs\.?|inr)?\s*`,
    String.raw`(?<whole>\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(?<fraction>\d+))?`,
    String.raw`(?:\s*(?<unit>${Object.keys(MULTIPLIERS).join("|")})(?!\p{L}))?`,
    String.raw`(?<suffix>\s*(?:/-|(?:rupees?|rupaye|rupay|rs|bucks)(?!\p{L})))?`,
    String.raw`(?![\p{L}\p{N}:/%-]|[.,]\d)`,
  ].join(""),
  "giu",
);

/** Hindi counts said before a unit: "dedh hazaar", "do lakh", "dhai sau". */
const SPOKEN_COUNTS: Record<string, [whole: string, fraction: string]> = {
  ek: ["1", ""],
  dedh: ["1", "5"],
  do: ["2", ""],
  dhai: ["2", "5"],
  dhaai: ["2", "5"],
  adhai: ["2", "5"],
  teen: ["3", ""],
  char: ["4", ""],
  chaar: ["4", ""],
  paanch: ["5", ""],
  panch: ["5", ""],
  chhe: ["6", ""],
  saat: ["7", ""],
  aath: ["8", ""],
  nau: ["9", ""],
  das: ["10", ""],
  bees: ["20", ""],
  pachas: ["50", ""],
  pachaas: ["50", ""],
};
const SPOKEN_UNITS: Record<string, number> = {
  sau: 100,
  hazar: 1_000,
  hazaar: 1_000,
  hajar: 1_000,
  hajaar: 1_000,
  lakh: 100_000,
  lac: 100_000,
};
const SPOKEN_PATTERN = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?<count>${Object.keys(SPOKEN_COUNTS).join("|")}) (?<unit>${Object.keys(SPOKEN_UNITS).join("|")})(?<suffix> (?:rupees?|rupaye|rupay|rs))?(?!\p{L})`,
  "giu",
);

export interface AmountMatch {
  text: string;
  start: number;
  end: number;
  paise: number;
}

/**
 * Finds amounts such as "₹2,000", "Rs 500", "2k", "1.5 lakh" and "500/-".
 * If any number has a currency sign, numbers without one are ignored, so
 * "3 coffees for ₹450" has one amount.
 */
export function findAmounts(text: string): AmountMatch[] {
  const matches: (AmountMatch & { hasCurrency: boolean })[] = [];

  for (const match of text.matchAll(AMOUNT_PATTERN)) {
    const { prefix, whole, fraction, unit, suffix } = match.groups!;
    const paise = toPaise(whole, fraction ?? "", unit);
    if (paise === null) continue;

    const leadingSpaces = match[0].length - match[0].trimStart().length;
    matches.push({
      text: match[0].trim(),
      start: match.index + leadingSpaces,
      end: match.index + match[0].length,
      paise,
      hasCurrency: Boolean(prefix || suffix),
    });
  }

  // "dedh hazaar": only a count followed by a unit, so "do" alone is a word.
  for (const match of text.matchAll(SPOKEN_PATTERN)) {
    const { count, unit, suffix } = match.groups!;
    const [whole, fraction] = SPOKEN_COUNTS[count.toLowerCase()];
    const paise = toPaise(
      whole,
      fraction,
      undefined,
      SPOKEN_UNITS[unit.toLowerCase()],
    );
    if (paise === null) continue;
    matches.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      paise,
      hasCurrency: Boolean(suffix),
    });
  }
  matches.sort((a, b) => a.start - b.start);

  const marked = matches.filter((match) => match.hasCurrency);
  return (marked.length > 0 ? marked : matches).map(
    ({ text: amountText, start, end, paise }) => ({
      text: amountText,
      start,
      end,
      paise,
    }),
  );
}

/** Returns paise only when the text contains exactly one amount. */
export function parseAmount(text: string): number | null {
  const amounts = findAmounts(text);
  return amounts.length === 1 ? amounts[0].paise : null;
}

/** Integer arithmetic only: "1.15" must become 115, never 114.999. */
function toPaise(
  whole: string,
  fraction: string,
  unit: string | undefined,
  spokenUnit = 1,
): number | null {
  const digits = BigInt(whole.replaceAll(",", "") + fraction);
  const multiplier =
    BigInt(unit ? MULTIPLIERS[unit.toLowerCase()] : 1) * BigInt(spokenUnit);
  const scaled = digits * multiplier * BigInt(100);
  const divisor = BigInt(10) ** BigInt(fraction.length);

  if (scaled % divisor !== BigInt(0)) return null; // smaller than one paisa
  const paise = scaled / divisor;
  if (paise <= BigInt(0) || paise > BigInt(MAX_PAISE)) return null;
  return Number(paise);
}

export function formatPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
