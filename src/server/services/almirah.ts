import "server-only";

import { dateInTimeZone } from "@/core/dates";
import { isAbout, type Memory } from "@/core/memory/recall";
import type { VaultHeader } from "@/core/vault/crypto";
import { asUser } from "@/server/db/as-user";
import { pushSubscriptions } from "@/server/db/schema";
import type { ServiceContext } from "./context";
import { type Due, listDues } from "./dues";
import { buildFeed, type FeedItem } from "./feed";
import { listRecentInputs } from "./inbox";
import { getSpending, listBalances, type PersonBalance } from "./ledger";
import { listShelf } from "./memories";
import { getRecovery, getVaultHeader } from "./vault";

export interface AlmirahView {
  /** Questions waiting for an answer, then the reply to the latest message. */
  slips: FeedItem[];
  /** Late or due today, and notes about today, such as a birthday. */
  today: { dues: Due[]; notes: Memory[] };
  shelf: Memory[];
  dues: Due[];
  balances: PersonBalance[];
  spentThisMonthPaise: number;
  /** Null until the user sets up their locker. */
  vaultHeader: VaultHeader | null;
  hasRecovery: boolean;
  /** What a new person has done so far, for the Get started card. */
  setup: { hasSaved: boolean; hasLocker: boolean; hasReminders: boolean };
}

const RECENT_INPUTS = 30;
/** After this, the last reply is old news and the desk is cleared. */
const REPLY_STAYS_MS = 10 * 60_000;

/** Everything the home screen shows, loaded together. */
export async function getAlmirah(
  context: ServiceContext,
): Promise<AlmirahView> {
  const { db, userId, now, timeZone } = context;
  const today = dateInTimeZone(now, timeZone);
  const monthStart = `${today.slice(0, 7)}-01`;

  return asUser(db, userId, async (tx) => {
    const [
      rows,
      shelf,
      dues,
      balances,
      spending,
      vaultHeader,
      recovery,
      devices,
    ] = await Promise.all([
      listRecentInputs(tx, RECENT_INPUTS),
      listShelf(tx, context),
      listDues(tx, now),
      listBalances(tx),
      getSpending(tx, monthStart),
      getVaultHeader(tx),
      getRecovery(tx),
      tx.select({ id: pushSubscriptions.id }).from(pushSubscriptions).limit(1),
    ]);

    const latest = rows.at(-1);
    const isFresh = (receivedAt: Date) =>
      now.getTime() - receivedAt.getTime() < REPLY_STAYS_MS;
    const onDesk = rows.filter(
      (row) => row.question || (row === latest && isFresh(row.receivedAt)),
    );

    const pending = dues.filter((due) => due.status === "pending");
    return {
      slips: await buildFeed(tx, context, onDesk, dues),
      today: {
        dues: pending.filter((due) => due.dueOn <= today),
        notes: shelf.filter((memory) => isAbout(memory, today)),
      },
      shelf,
      dues: pending,
      balances: balances.filter((person) => person.balancePaise !== 0),
      spentThisMonthPaise: spending.totalPaise,
      vaultHeader,
      hasRecovery: recovery !== null,
      setup: {
        hasSaved: rows.length > 0,
        hasLocker: vaultHeader !== null,
        hasReminders: devices.length > 0,
      },
    };
  });
}
