import type { Metadata } from "next";

import { Slip } from "@/components/slip";
import { NewPasswordForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-4 py-10">
      <h1 className="display text-4xl">Choose a new password</h1>
      <p className="text-lg">
        This is for logging in. Your locker passphrase stays the same.
      </p>
      <Slip>
        <NewPasswordForm />
      </Slip>
    </main>
  );
}
