import type { Metadata } from "next";

import { ContactLink, LegalPage } from "@/features/legal/legal-page";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="19 December 2026"
      intro={
        <p>
          LIFE OS keeps the things you&apos;d otherwise text yourself. This page
          says what it stores, who helps run it, and how to take your things out
          or delete them. There are no ads, no trackers, and nothing is sold.
        </p>
      }
      sections={[
        {
          heading: "What LIFE OS keeps",
          body: (
            <ul>
              <li>
                <strong>Your account:</strong> your email address. If you use
                Google to log in, Google shares your name, email and profile
                picture; LIFE OS uses only your name and email.
              </li>
              <li>
                <strong>What you write:</strong> each message exactly as you
                wrote it, and what LIFE OS made of it: notes, bills, reminders,
                money records, and the names of people you mention.
              </li>
              <li>
                <strong>Photos and PDFs</strong> you put on your shelf or in
                Bills, in private storage. Each one opens through a link that
                works for one minute.
              </li>
              <li>
                <strong>Your locker and diary,</strong> including their photos,
                are encrypted on your device with a key made from your
                passphrase. LIFE OS stores only the encrypted version, and
                can&apos;t read it.
              </li>
              <li>
                <strong>Fingerprint or face unlock,</strong> if you set it up.
                Your fingerprint never leaves your phone or laptop. The device
                gives back a secret that locks a copy of your locker key, and we
                store only that locked copy.
              </li>
              <li>
                <strong>Your family space,</strong> if you start or join one:
                its name, what each person is called there, and the notes and
                bills you share. Everyone in it can see and change them.
              </li>
              <li>
                <strong>Email recovery for the locker,</strong> if you leave it
                on. Your device makes a spare key, and LIFE OS keeps it sealed
                with a secret only the server has. It comes out only after you
                open a link sent to your email. This means that someone with
                full control of the server and your email could open your
                locker. Turn it off in Account if you&apos;d rather nobody could
                ever help you get back in.
              </li>
              <li>
                <strong>Your choices:</strong> settings, your UPI ID if you add
                one, and the address your phone or browser gives for
                notifications.
              </li>
              <li>
                <strong>A daily count of AI requests,</strong> to keep costs
                fair. It holds numbers only, never your words, and is deleted
                after a week.
              </li>
              <li>
                <strong>On your device only:</strong> messages written offline
                until they&apos;re sent, and small things such as whether you
                hid the Get started card.
              </li>
            </ul>
          ),
        },
        {
          heading: "When AI is used",
          body: (
            <>
              <p>
                Most messages are read by LIFE OS&apos;s own rules, with no AI.
                Google&apos;s Gemini AI is used only:
              </p>
              <ul>
                <li>for a message about money the rules can&apos;t read;</li>
                <li>to read a photo of a bill you add to Bills;</li>
                <li>
                  if you turn on Smart search: your shelf, bill and money notes,
                  and the questions you ask.
                </li>
              </ul>
              <p>
                Locker and diary entries are never sent to any AI. Google&apos;s
                terms say that on its free plan, it may use what&apos;s sent to
                improve its services; on its paid plan, it doesn&apos;t.
              </p>
            </>
          ),
        },
        {
          heading: "Who helps run LIFE OS",
          body: (
            <ul>
              <li>
                <strong>Supabase</strong> stores the database, logins and files.
              </li>
              <li>
                <strong>Vercel</strong> runs the website.
              </li>
              <li>
                <strong>Google</strong> provides Gemini, as above, and Google
                login if you use it.
              </li>
              <li>
                <strong>Upstash</strong> times reminders. It receives only a
                reminder&apos;s number, not what it says.
              </li>
              <li>
                <strong>Resend</strong> sends emails, such as password resets.
              </li>
              <li>
                <strong>Google, Apple or Mozilla</strong> deliver notifications
                to your phone or browser. A reminder shows its title and amount.
              </li>
              <li>
                <strong>Your browser&apos;s voice typing,</strong> if you use
                the microphone. Chrome sends the sound to Google to turn it into
                text.
              </li>
            </ul>
          ),
        },
        {
          heading: "Your choices",
          body: (
            <ul>
              <li>
                <strong>Download your data</strong> any time from Account. The
                locker and diary come out encrypted.
              </li>
              <li>
                <strong>Delete your account</strong> from Account. It removes
                everything, including your files. Supabase may keep backups for
                a short time.
              </li>
              <li>
                <strong>Turn off Smart search,</strong> and everything it made
                is deleted.
              </li>
              <li>
                <strong>Turn off notifications</strong> or the morning summary
                in Account.
              </li>
            </ul>
          ),
        },
        {
          heading: "Age",
          body: <p>LIFE OS is for people aged 18 and over.</p>,
        },
        {
          heading: "Changes and questions",
          body: (
            <p>
              If this page changes, the date at the top changes too. For
              questions, or to ask what LIFE OS holds about you, write to{" "}
              <ContactLink />.
            </p>
          ),
        },
      ]}
    />
  );
}
