import { Button } from "@/components/button";
import { NavLink } from "@/components/nav-link";
import { logOut } from "@/features/auth/actions";
import { requireUser } from "@/server/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-t-4 border-b border-t-cloth border-b-rule bg-sheet">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-5 px-4 py-2">
          <span className="text-lg font-semibold whitespace-nowrap text-cloth">
            LIFE OS
          </span>
          <nav aria-label="Main" className="flex gap-4">
            <NavLink href="/inbox">Inbox</NavLink>
            <NavLink href="/people">People</NavLink>
          </nav>
          <form action={logOut} className="ml-auto">
            <Button type="submit" variant="quiet">
              Log out
            </Button>
          </form>
        </div>
      </header>
      {children}
    </div>
  );
}
