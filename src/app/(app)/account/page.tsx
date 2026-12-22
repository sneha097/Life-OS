import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { ChangeKeyForm } from "@/features/account/change-key-form";
import { PasskeySetting } from "@/features/account/passkey-setting";
import { RecoverySetting } from "@/features/account/recovery-setting";
import { formatDate } from "@/core/dates";
import { DeleteAccount } from "@/features/account/delete-account";
import { LogOutButton } from "@/features/account/log-out-button";
import { Notifications } from "@/features/account/notifications";
import { SettingSwitch } from "@/features/account/setting-switch";
import { UpiForm } from "@/features/account/upi-form";
import { InstallCard } from "@/features/app/install-card";
import { requireUser } from "@/server/auth/session";
import { asUser } from "@/server/db/as-user";
import { getServiceContext } from "@/server/services/context";
import { readSettings } from "@/server/services/settings";
import {
  getRecovery,
  getVaultHeader,
  listPasskeys,
} from "@/server/services/vault";
import { isRecoveryAvailable } from "@/server/vault/recovery";
import { isDemoUser } from "@/server/demo/demo";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const { email, name } = await requireUser();
  const isDemo = isDemoUser(email);
  const { db, userId } = await getServiceContext();
  const [vaultHeader, recovery, settings, passkeys] = await asUser(
    db,
    userId,
    (tx) =>
      Promise.all([
        getVaultHeader(tx),
        getRecovery(tx),
        readSettings(tx),
        listPasskeys(tx),
      ]),
  );
  const hasAi = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
      <h1 className="display text-4xl">Account</h1>
      {isDemo && (
        <p className="max-w-prose rounded-md bg-brass/25 p-3">
          This is the shared demo, so the locker key, fingerprint unlock,
          recovery and deleting the account are hidden. Make your own account to
          try them.
        </p>
      )}

      <Section title="On your phone">
        <InstallCard />
      </Section>

      <Section title="Reminders">
        <Notifications />
        <div className="mt-4 border-t-2 border-dashed border-rule pt-4">
          <SettingSwitch
            name="morningSummary"
            label="Morning summary"
            detail="At 8 every morning, one notification with what's due that day. Nothing comes on a quiet day."
            isOn={settings.morningSummary}
          />
        </div>
      </Section>

      <Section title="Getting paid back">
        <p className="mb-3">
          When someone owes you, their page has a button that opens WhatsApp
          with a polite reminder. Add your UPI ID to put it in the message.
        </p>
        <UpiForm upiId={settings.upiId} />
      </Section>

      {hasAi && (
        <Section title="Smart search">
          <SettingSwitch
            name="smartSearch"
            label="Search by meaning"
            detail={
              <>
                <p>
                  Ask “when is my train?” and get an answer from a note that
                  only says “PNR 4521890765, 20 Dec”.
                </p>
                <p className="mt-2">
                  Your shelf, bills and money notes go to Google&apos;s AI to do
                  this. Locker and diary entries never do. Turning it off
                  deletes what was made.
                </p>
              </>
            }
            isOn={settings.smartSearch}
          />
        </Section>
      )}

      {vaultHeader && !isDemo && (
        <Section title="Locker passphrase">
          <ChangeKeyForm header={vaultHeader} />
        </Section>
      )}

      {vaultHeader && !isDemo && (
        <Section title="Fingerprint or face unlock">
          <PasskeySetting
            header={vaultHeader}
            email={email ?? "LIFE OS"}
            name={name ?? email ?? "Me"}
            passkeys={passkeys.map(({ id, label, createdAt }) => ({
              id,
              label,
              addedOn: formatDate(createdAt.toISOString().slice(0, 10)),
            }))}
          />
        </Section>
      )}

      {vaultHeader && isRecoveryAvailable() && !isDemo && (
        <Section title="If you forget your passphrase">
          <RecoverySetting header={vaultHeader} isOn={recovery !== null} />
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
        {!isDemo && (
          <div className="mt-5 border-t-2 border-dashed border-rule pt-4">
            <DeleteAccount />
          </div>
        )}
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
