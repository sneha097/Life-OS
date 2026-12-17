export interface OpenBill {
  id: string;
  title: string;
  amountPaise: number | null;
  dueOn: string;
}

/** Words that don't help tell one bill from another. */
const NOISE = new Set(
  "a the my of for to ka ki ke bill bills payment pay monthly month this last due".split(
    " ",
  ),
);

/**
 * Finds open bills that a payment could be for. "electricity" matches
 * "MSEDCL electricity bill", and a bare "the bill" matches every open bill.
 */
export function findMatchingBills(
  payment: string,
  bills: OpenBill[],
): OpenBill[] {
  const paid = keywords(payment);
  if (paid.size === 0) return bills;

  return bills.filter((bill) => {
    const billed = keywords(bill.title);
    if (billed.size === 0) return false;
    return billed.isSubsetOf(paid) || paid.isSubsetOf(billed);
  });
}

function keywords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((word) => !NOISE.has(word)));
}
