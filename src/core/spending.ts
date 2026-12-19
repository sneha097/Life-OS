/**
 * Where the money went: each expense gets a category from its words, then
 * the month is added up by category. Pure, so it runs anywhere.
 */

export const CATEGORIES = {
  food: {
    name: "Food and eating out",
    words:
      "dinner lunch breakfast food zomato swiggy restaurant hotel cafe coffee chai tea pizza burger biryani snacks dessert icecream nashta khana",
  },
  groceries: {
    name: "Groceries",
    words:
      "grocery groceries sabzi sabji vegetables veggies fruits milk doodh blinkit zepto instamart bigbasket dmart kirana ration atta",
  },
  travel: {
    name: "Travel",
    words:
      "uber ola rapido cab taxi auto petrol diesel fuel metro train flight bus toll parking irctc travel ticket tickets",
  },
  home: {
    name: "Home and rent",
    words:
      "rent maintenance maid bai cook society electrician plumber furniture repair",
  },
  bills: {
    name: "Bills and recharges",
    words:
      "electricity bijli wifi internet broadband recharge mobile phone gas cylinder water dth bill bills insurance emi",
  },
  shopping: {
    name: "Shopping",
    words:
      "shopping amazon flipkart myntra ajio meesho nykaa clothes kapde shoes dress shirt jeans gift gifts",
  },
  health: {
    name: "Health",
    words:
      "medicine medicines dawai doctor pharmacy chemist hospital clinic gym test checkup dentist",
  },
  fun: {
    name: "Fun and outings",
    words:
      "movie movies netflix spotify prime hotstar concert party trip outing games game drinks",
  },
} as const;

export type Category = keyof typeof CATEGORIES | "other";

const WORD_TO_CATEGORY = new Map<string, keyof typeof CATEGORIES>(
  Object.entries(CATEGORIES).flatMap(([key, { words }]) =>
    words.split(" ").map((word) => [word, key as keyof typeof CATEGORIES]),
  ),
);

export function categoryName(category: Category): string {
  return category === "other" ? "Everything else" : CATEGORIES[category].name;
}

/** The first word that names a category decides it. */
export function categorize(text: string): Category {
  for (const word of text.toLowerCase().split(/[^\p{L}]+/u)) {
    const category = WORD_TO_CATEGORY.get(word);
    if (category) return category;
  }
  return "other";
}

export interface Expense {
  /** How to show it, such as "Groceries". */
  label: string;
  /** Every word known about it, to find its category. */
  text: string;
  amountPaise: number;
}

export interface SpendingSummary {
  totalPaise: number;
  /** Biggest first. Each share is a whole percent of the total. */
  categories: {
    category: Category;
    totalPaise: number;
    share: number;
    count: number;
  }[];
  biggest: Expense | null;
}

export function summarizeSpending(expenses: Expense[]): SpendingSummary {
  const totals = new Map<Category, { totalPaise: number; count: number }>();
  for (const { text, amountPaise } of expenses) {
    const category = categorize(text);
    const entry = totals.get(category) ?? { totalPaise: 0, count: 0 };
    entry.totalPaise += amountPaise;
    entry.count += 1;
    totals.set(category, entry);
  }
  const totalPaise = expenses.reduce(
    (sum, { amountPaise }) => sum + amountPaise,
    0,
  );
  const categories = [...totals.entries()]
    .map(([category, entry]) => ({
      category,
      ...entry,
      share: totalPaise ? Math.round((entry.totalPaise / totalPaise) * 100) : 0,
    }))
    .sort((a, b) => b.totalPaise - a.totalPaise);
  const biggest = expenses.reduce<Expense | null>(
    (top, expense) =>
      !top || expense.amountPaise > top.amountPaise ? expense : top,
    null,
  );
  return { totalPaise, categories, biggest };
}

/** "2026-12" to "2026-11", and so on. */
export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

export function monthName(month: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}
