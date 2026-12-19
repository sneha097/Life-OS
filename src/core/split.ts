/**
 * Shares an amount equally between the writer and others. Paise that don't
 * divide evenly stay with the writer, so the others never owe a fraction.
 */
export function splitEvenly(
  totalPaise: number,
  others: number,
): { yoursPaise: number; eachPaise: number } {
  const eachPaise = Math.floor(totalPaise / (others + 1));
  return { yoursPaise: totalPaise - eachPaise * others, eachPaise };
}
