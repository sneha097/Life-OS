import Link from "next/link";

export interface LegalSection {
  heading: string;
  body: React.ReactNode;
}

/** The address people can write to. Set it in NEXT_PUBLIC_CONTACT_EMAIL. */
export function ContactLink() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return email ? (
    <a href={`mailto:${email}`} className="underline underline-offset-4">
      {email}
    </a>
  ) : (
    <>the person who runs this copy of LIFE OS</>
  );
}

/** A plain page of policy text, readable on a phone. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href="/"
        className="display text-2xl underline-offset-4 hover:underline"
      >
        LIFE OS
      </Link>
      <h1 className="mt-8 display text-4xl">{title}</h1>
      <p className="mt-2 text-muted">Last updated {updated}</p>
      <div className="mt-6 text-lg leading-relaxed">{intro}</div>
      {sections.map(({ heading, body }) => (
        <section key={heading} className="mt-8">
          <h2 className="mb-2 text-xl font-bold">{heading}</h2>
          <div className="space-y-3 leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
            {body}
          </div>
        </section>
      ))}
      <nav
        aria-label="Policies"
        className="mt-12 flex gap-6 border-t-2 border-dashed border-ink/20 pt-4"
      >
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy
        </Link>
        <Link href="/terms" className="underline underline-offset-4">
          Terms
        </Link>
        <Link href="/" className="underline underline-offset-4">
          Home
        </Link>
      </nav>
    </main>
  );
}
