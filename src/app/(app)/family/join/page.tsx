import type { Metadata } from "next";
import Link from "next/link";

import { Slip } from "@/components/slip";
import { firstName } from "@/features/family/first-name";
import { JoinFamily } from "@/features/family/join-family";
import { requireUser } from "@/server/auth/session";
import { getServiceContext } from "@/server/services/context";
import { readInvite } from "@/server/services/family";

export const metadata: Metadata = { title: "Join a family" };

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code = "" } = await searchParams;
  const [context, user] = await Promise.all([
    getServiceContext(),
    requireUser(),
  ]);
  const invite = code.length <= 100 ? await readInvite(context, code) : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-4 display text-4xl">Join a family</h1>
      <Slip>
        {invite ? (
          <JoinFamily
            code={code}
            familyName={invite.familyName}
            suggestedName={firstName(user)}
          />
        ) : (
          <div className="space-y-3">
            <p>
              This invite has expired or was already used. Ask for a new link.
            </p>
            <Link href="/family" className="font-semibold underline">
              Go to Family
            </Link>
          </div>
        )}
      </Slip>
    </main>
  );
}
