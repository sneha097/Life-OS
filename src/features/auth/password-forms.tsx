"use client";

import { useActionState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { type AuthState, sendResetLink, setNewPassword } from "./actions";

const EMPTY: AuthState = { email: "" };

export function ForgotPasswordForm() {
  const [state, action, isPending] = useActionState(sendResetLink, EMPTY);
  return (
    <form action={action} className="space-y-4">
      <TextField
        key={state.email}
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        required
      />
      <Result state={state} />
      <Button type="submit" disabled={isPending}>
        Send me a link
      </Button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, isPending] = useActionState(setNewPassword, EMPTY);
  return (
    <form action={action} className="space-y-4">
      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Result state={state} />
      <Button type="submit" disabled={isPending}>
        Save password
      </Button>
    </form>
  );
}

function Result({ state }: { state: AuthState }) {
  return (
    <div aria-live="polite" className="font-semibold">
      {state.error && <p className="text-berry">{state.error}</p>}
      {state.notice && <p className="text-leaf">{state.notice}</p>}
    </div>
  );
}
