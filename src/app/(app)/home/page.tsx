import type { Metadata } from "next";

import { dateInTimeZone } from "@/core/dates";
import { Almirah } from "@/features/almirah/almirah";
import { describeBills, describeMoney } from "@/features/almirah/describe";
import { Composer } from "@/features/desk/composer";
import { Feed } from "@/features/desk/feed";
import { GetStarted } from "@/features/desk/get-started";
import { Room } from "@/features/almirah/room";
import { Today } from "@/features/almirah/today";
import { getAlmirah } from "@/server/services/almirah";
import { requireUser } from "@/server/auth/session";
import { getServiceContext } from "@/server/services/context";
import { recoveryState } from "@/server/vault/recovery";
import { isDemoUser } from "@/server/demo/demo";

export const metadata: Metadata = { title: "Almirah" };

/** Reading a photo of a bill can take a while. */
export const maxDuration = 60;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ write?: string | string[] }>;
}) {
  // "?write=" fills the box, as a person's page does to settle up.
  const { write } = await searchParams;
  const initialText = typeof write === "string" ? write.slice(0, 1000) : "";
  const context = await getServiceContext();
  const user = await requireUser();
  const view = await getAlmirah(context);
  const today = dateInTimeZone(context.now, context.timeZone);
  const { shelf, dues, balances, spentThisMonthPaise, vaultHeader } = view;

  // A first thing to try for each place that's still empty.
  const examples = [
    shelf.length === 0 && {
      label: "where you parked",
      text: "Parked at B2 pillar 14",
    },
    dues.length === 0 && {
      label: "a monthly bill",
      text: "Rent 12000 due on 1st every month",
    },
    balances.length === 0 && {
      label: "money you lent",
      text: "Lent Rahul 2000",
    },
  ].filter((example) => example !== false);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-4 pb-12 xl:max-w-6xl">
      <Room
        desk={
          <>
            <p className="mb-2 text-lg font-semibold text-muted">
              {greet(context.now, context.timeZone, user.name)}
            </p>
            <h1 className="mb-4 display text-4xl sm:text-5xl">
              What should I keep for you?
            </h1>
            <Composer
              initialText={initialText}
              vaultHeader={vaultHeader}
              recovery={recoveryState(view.hasRecovery)}
              examples={examples.slice(0, 2)}
            />
            {!isDemoUser(user.email) && <GetStarted {...view.setup} />}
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
              notes: shelf.slice(0, 4).map(({ text, photoId }) => ({
                text,
                photoId: photoId ?? null,
              })),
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

/** "Good evening, Sneha." Only the first name, and only if Google gave one. */
function greet(now: Date, timeZone: string, name: string | null): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone,
    }).format(now),
  );
  const part =
    hour < 5 || hour >= 17 ? "evening" : hour < 12 ? "morning" : "afternoon";
  const first = name?.split(/\s+/)[0];
  return first ? `Good ${part}, ${first}.` : `Good ${part}.`;
}
