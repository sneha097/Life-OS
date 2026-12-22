import "server-only";
import { eq } from "drizzle-orm";
import { authUsers } from "drizzle-orm/supabase";

import { DEFAULT_TIME_ZONE, dateInTimeZone } from "@/core/dates";
import { createVault, seal } from "@/core/vault/crypto";
import type { Database } from "@/server/db/as-user";
import {
  aiUsage,
  entities,
  inputs,
  noteVectors,
  obligations,
  pushSubscriptions,
  reminders,
  settings,
  transactions,
  vaults,
} from "@/server/db/schema";
import { serverEnv } from "@/server/env";
import type { ServiceContext } from "@/server/services/context";
import {
  addFamilyBill,
  addFamilyNote,
  createFamily,
  leaveFamily,
} from "@/server/services/family";
import { submitMessage } from "@/server/services/inbox";
import { saveVaultHeader, saveVaultItem } from "@/server/services/vault";

/**
 * A shared demo account, so people can look around without signing up. It
 * starts full of sample life, and the daily job puts it back every night.
 */

/** Shown on screen, so visitors can open the sample locker. */
export const DEMO_PASSPHRASE = "demo locker key";

/** What a visitor would type, in the order it would happen. Rules read all of them. */
const MESSAGES = [
  "Rent 18000 due on 1st every month",
  "Electricity bill 1240 due on 28th",
  "Lent Rahul 2000 for the concert tickets",
  "Mummy ko 1500 dene hain",
  "Train to Mathura on 20 Jan, PNR 4521890765",
  "Spent 640 on groceries",
  "Spent 350 on petrol",
  "Paid 1999 for Netflix",
  "Parked at B2, pillar 14",
  "Wifi name is Singh_Home_5G",
  "Passport expires on 15 March 2027",
  "Doctor appointment on Friday at 6pm",
  "Gym fees 2500 every month on the 5th",
];

const SECRETS = [
  { name: "Netflix", secret: "demo-not-real-1234" },
  { name: "Locker at the bank", secret: "Branch: MG Road, locker 117" },
];

const DIARY = [
  "First week at the new job. Nervous, but the team is kind.",
  "Called Nani today. She wants us all home for Holi.",
];

export function demoAccount(): { email: string; password: string } | null {
  const { DEMO_EMAIL, DEMO_PASSWORD } = serverEnv();
  return DEMO_EMAIL && DEMO_PASSWORD
    ? { email: DEMO_EMAIL, password: DEMO_PASSWORD }
    : null;
}

export function isDemoUser(email: string | null): boolean {
  const demo = demoAccount();
  return Boolean(
    demo && email && demo.email.toLowerCase() === email.toLowerCase(),
  );
}

/** Fills the demo account if it's empty, for the very first visitor. */
export async function readyDemo(db: Database, userId: string, now: Date) {
  const [anyInput] = await db
    .select({ id: inputs.id })
    .from(inputs)
    .where(eq(inputs.userId, userId))
    .limit(1);
  if (!anyInput) await resetDemo(db, userId, now);
}

/** For the daily job: puts the demo account back, if there is one. */
export async function resetDemoAccount(db: Database, now: Date) {
  const demo = demoAccount();
  if (!demo) return false;
  const [user] = await db
    .select({ id: authUsers.id })
    .from(authUsers)
    .where(eq(authUsers.email, demo.email));
  if (!user) return false;
  await resetDemo(db, user.id, now);
  return true;
}

export async function resetDemo(db: Database, userId: string, now: Date) {
  const context: ServiceContext = {
    db,
    userId,
    now,
    timeZone: DEFAULT_TIME_ZONE,
  };

  // Empty it. Order matters: rows that point at others go first.
  await leaveFamily(context);
  await db.transaction(async (tx) => {
    for (const table of [
      reminders,
      noteVectors,
      transactions,
      obligations,
      inputs,
      entities,
      vaults, // takes its entries and passkeys with it
      settings,
      pushSubscriptions,
      aiUsage,
    ]) {
      await tx.delete(table).where(eq(table.userId, userId));
    }
  });

  // Messages go through the same path as typing them, so they look real.
  for (const text of MESSAGES) await submitMessage(context, text, null);

  // The locker, sealed here exactly as a browser would seal it.
  const { header, key } = await createVault(DEMO_PASSPHRASE);
  await saveVaultHeader(context, header);
  const entries = [
    ...SECRETS.map((value) => ({ kind: "secret" as const, value })),
    ...DIARY.map((text) => ({ kind: "diary" as const, value: { text } })),
  ];
  for (const { kind, value } of entries) {
    const id = crypto.randomUUID();
    const sealed = await seal(key, value, `${kind}:${id}`);
    await saveVaultItem(context, { id, kind, ...sealed });
  }

  // A family space with a couple of shared things.
  await createFamily(context, { familyName: "Demo family", myName: "You" });
  const today = dateInTimeZone(now, DEFAULT_TIME_ZONE);
  await addFamilyBill(context, {
    title: "Maid salary",
    amountPaise: 400000,
    dueOn: `${today.slice(0, 8)}28`,
    repeats: "monthly",
  });
  await addFamilyNote(context, "Gas cylinder booked, should come by Friday.");
  await addFamilyNote(context, "Nani's BP tablet: one after breakfast.");
}
