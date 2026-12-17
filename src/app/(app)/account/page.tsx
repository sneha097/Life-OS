import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { ChangeKeyForm } from "@/features/account/change-key-form";
import { DeleteAccount } from "@/features/account/delete-account";
import { LogOutButton } from "@/features/account/log-out-button";
import { Notifications } from "@/features/account/notifications";
import { InstallCard } from "@/features/app/install-card";
import { requireUser } from "@/server/auth/session";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { getVaultHeader } from "@/server/services/vault";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const { email } = await requireUser();
  const { db, userId } = await getServiceContext();
  const vaultHeader = await asUser(db, userId, getVaultHeader);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
      <h1 className="display text-4xl">Account</h1>

      <Section title="On your phone">
        <InstallCard />
      </Section>

      <Section title="Reminders">
        <Notifications />
      </Section>

      {vaultHeader && (
        <Section title="Locker passphrase">
          <ChangeKeyForm header={vaultHeader} />
        </Section>
      )}

      <Section title="Your data">
        <p className="mb-3">
          Download everything you&apos;ve written, with your bills and money.
          Locker and diary entries stay encrypted in the file.
        </p>
        <a
          href="/account/export"
          download
          className="inline-grid min-h-11 place-items-center rounded-md bg-ink/10 px-4 font-semibold hover:bg-ink/20"
        >
          Download my data
        </a>
      </Section>

      <Section title="Log out">
        <p className="mb-3 break-words">You&apos;re logged in as {email}.</p>
        <LogOutButton />
        <div className="mt-5 border-t-2 border-dashed border-rule pt-4">
          <DeleteAccount />
        </div>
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
    <section>
      <Slip>
        <h2 className="mb-2 display text-xl">{title}</h2>
        {children}
      </Slip>
    </section>
  );
}
