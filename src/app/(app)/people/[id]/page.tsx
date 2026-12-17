import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { Slip } from "@/components/slip";
import { LedgerCard } from "@/features/people/ledger-card";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { getPersonLedger } from "@/server/services/ledger";

export const metadata: Metadata = { title: "Ledger" };

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();

  const { db, userId } = await getServiceContext();
  const ledger = await asUser(db, userId, (tx) => getPersonLedger(tx, id.data));
  if (!ledger) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Slip>
        <LedgerCard ledger={ledger} headingLevel="h1" />
      </Slip>
    </main>
  );
}
