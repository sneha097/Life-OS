import type { Metadata } from "next";

import { ContactLink, LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="19 December 2026"
      intro={
        <p>
          LIFE OS is a personal project, offered free while it&apos;s new. By
          using it, you agree to these terms. The{" "}
          <a href="/privacy" className="underline underline-offset-4">
            privacy page
          </a>{" "}
          says what happens to your things.
        </p>
      }
      sections={[
        {
          heading: "Using LIFE OS",
          body: (
            <ul>
              <li>You must be 18 or over.</li>
              <li>
                Keep your password and locker passphrase to yourself. If you
                forget the passphrase, an email link gets you back in, but only
                if email recovery is on. Without it, the locker and diary
                can&apos;t be recovered.
              </li>
              <li>
                Don&apos;t store card numbers, CVVs, OTPs or payment PINs. LIFE
                OS refuses them, for your safety.
              </li>
              <li>
                Don&apos;t use LIFE OS to break the law, to harm anyone, or to
                overload it on purpose.
              </li>
            </ul>
          ),
        },
        {
          heading: "Fair use",
          body: (
            <p>
              AI features have a daily limit for each person, so one account
              can&apos;t use up what everyone shares. Past the limit, LIFE OS
              still saves what you write and reads it with its own rules.
            </p>
          ),
        },
        {
          heading: "No guarantees",
          body: (
            <>
              <p>
                LIFE OS is offered as it is. It tries hard, but it can misread a
                message, and a reminder can arrive late or not at all, for
                example when a phone is off. Don&apos;t rely on it alone for
                anything that would be costly to miss.
              </p>
              <p>
                It isn&apos;t financial, legal or medical advice. Money records
                are only as right as what was written.
              </p>
            </>
          ),
        },
        {
          heading: "Ending",
          body: (
            <p>
              You can delete your account at any time from Account. An account
              that breaks these terms may be suspended. LIFE OS may change or
              stop, and if it stops, you&apos;ll get a chance to download your
              data first.
            </p>
          ),
        },
        {
          heading: "Questions",
          body: (
            <p>
              Write to <ContactLink />.
            </p>
          ),
        },
      ]}
    />
  );
}
