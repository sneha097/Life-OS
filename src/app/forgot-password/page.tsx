import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { ForgotPasswordForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-4 py-10">
      <h1 className="display text-4xl">Forgot your password?</h1>
      <p className="text-lg">
        I&apos;ll email you a link to choose a new one. Open it in this same
        browser.
      </p>
      <Slip>
        <ForgotPasswordForm />
      </Slip>
    </main>
  );
}
