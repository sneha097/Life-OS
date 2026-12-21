import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { dateInTimeZone } from "@/core/dates";
import { FamilyBills } from "@/features/family/family-bills";
import { FamilyNotes } from "@/features/family/family-notes";
import { FamilyPeople } from "@/features/family/family-people";
import { firstName } from "@/features/family/first-name";
import { StartFamily } from "@/features/family/start-family";
import { requireUser } from "@/server/auth/session";
import { getServiceContext } from "@/server/services/context";
import { getFamily } from "@/server/services/family";

export const metadata: Metadata = { title: "Family" };

export default async function FamilyPage() {
  const context = await getServiceContext();
  const [family, user] = await Promise.all([getFamily(context), requireUser()]);

  if (!family) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-6">
        <h1 className="mb-4 display text-4xl">Family</h1>
        <Slip>
          <StartFamily suggestedName={firstName(user)} />
        </Slip>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
      <h1 className="display text-4xl">{family.name}</h1>
      <Section title="Bills we share">
        <FamilyBills
          bills={family.bills}
          today={dateInTimeZone(context.now, context.timeZone)}
        />
      </Section>
      <Section title="Notes for everyone">
        <FamilyNotes notes={family.notes} />
      </Section>
      <Section title="Who's in">
        <FamilyPeople
          familyName={family.name}
          members={family.members}
          isOwner={family.isOwner}
        />
      </Section>
    </main>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 display text-xl">{title}</h2>
      <Slip>{children}</Slip>
    </section>
  );
}
