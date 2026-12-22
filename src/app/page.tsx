import { LoginCard, Promises } from "@/features/auth/login-card";
import { TryIt } from "@/features/try-it/try-it";
import { TryDemo } from "@/features/demo/try-demo";
import { demoAccount } from "@/server/demo/demo";

/**
 * The first thing a visitor sees: what LIFE OS is, the login, and below it
 * a working trial that saves nothing. Logged-in people go straight home.
 */
export default function FrontPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 xl:max-w-6xl">
      <header className="flex items-center justify-between py-4">
        <span className="display text-2xl">LIFE OS</span>
        <a
          href="#try"
          className="inline-flex min-h-11 items-center rounded-md px-4 font-semibold transition-colors hover:bg-ink/10"
        >
          Try it first
        </a>
      </header>

      <section className="grid items-center gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16 lg:pt-10">
        <div>
          <h1 className="display text-4xl sm:text-6xl">
            Stop texting yourself.
          </h1>
          <p className="mt-4 text-xl">
            PNRs, passwords, bills, where you parked, who owes you. Write it
            here once, in English or Hinglish, and just ask when you need it.
          </p>
          <Promises className="mt-8 hidden lg:block" />
        </div>
        <div className="space-y-6">
          <LoginCard />
          {demoAccount() && <TryDemo />}
        </div>
      </section>

      <section
        id="try"
        aria-labelledby="try-heading"
        className="mt-16 scroll-mt-4 border-t-2 border-dashed border-ink/20 pt-10"
      >
        <TryIt>
          <h2 id="try-heading" className="display text-3xl sm:text-4xl">
            Try it first
          </h2>
          <p className="mt-2 mb-6 text-lg">
            No account needed, and nothing here is saved. Write a note, a bill
            or money you lent, and watch where it goes.
          </p>
        </TryIt>
      </section>

      <footer className="mt-16 flex flex-wrap gap-6 border-t-2 border-dashed border-ink/20 pt-4 text-muted">
        <a href="/privacy" className="underline underline-offset-4">
          Privacy
        </a>
        <a href="/terms" className="underline underline-offset-4">
          Terms
        </a>
      </footer>
    </main>
  );
}
