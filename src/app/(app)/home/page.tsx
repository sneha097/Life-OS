import type { Metadata } from "next";

import { dateInTimeZone } from "@/core/dates";
import { Almirah } from "@/features/almirah/almirah";
import { describeBills, describeMoney } from "@/features/almirah/describe";
import { Composer } from "@/features/desk/composer";
import { Feed } from "@/features/desk/feed";
import { Room } from "@/features/almirah/room";
import { Today } from "@/features/almirah/today";
import { getAlmirah } from "@/server/services/almirah";
import { getServiceContext } from "@/server/services/context";

export const metadata: Metadata = { title: "Almirah" };

/** Reading a photo of a bill can take a while. */
export const maxDuration = 60;

export default async function HomePage() {
  const context = await getServiceContext();
  const view = await getAlmirah(context);
  const today = dateInTimeZone(context.now, context.timeZone);
  const { shelf, dues, balances, spentThisMonthPaise, vaultHeader } = view;

  // A first thing to try for each place that's still empty.
  const examples = [
    shelf.length === 0 && "Parked at B2 pillar 14",
    dues.length === 0 && "Rent 12000 due on 1st every month",
    balances.length === 0 && "Lent Rahul 2000",
  ].filter((example) => example !== false);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-4 pb-12 xl:max-w-6xl">
      <Room
        desk={
          <>
            <h1 className="mb-4 display text-4xl sm:text-5xl">
              What should I keep for you?
            </h1>
            <Composer
              vaultHeader={vaultHeader}
              examples={examples.slice(0, 2)}
            />
            <Today today={today} {...view.today} />
            {view.slips.length > 0 && (
              <div className="mt-5">
                <Feed items={view.slips} today={today} />
              </div>
            )}
          </>
        }
        almirah={
          <Almirah
            canOpen
            contents={{
              notes: shelf.slice(0, 4).map((memory) => memory.text),
              noteCount: shelf.length,
              bills: describeBills(dues, today),
              money: describeMoney(balances, spentThisMonthPaise),
              hasLocker: vaultHeader !== null,
            }}
          />
        }
      />
    </main>
  );
}
