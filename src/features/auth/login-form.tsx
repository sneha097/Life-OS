"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { authenticate, type AuthState } from "./actions";

export function LoginForm({ initialState }: { initialState: AuthState }) {
  const [state, action, isPending] = useActionState(authenticate, initialState);

  return (
    <form action={action} className="space-y-4">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        key={state.email}
        required
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        minLength={8}
        required
      />

      <Link
        href="/forgot-password"
        className="inline-block text-muted underline underline-offset-4"
      >
        Forgot password?
      </Link>

      <div aria-live="polite">
        {state.error && <p className="text-berry">{state.error}</p>}
        {state.notice && <p className="text-leaf">{state.notice}</p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="mode" value="login" disabled={isPending}>
          Log in
        </Button>
        <Button
          type="submit"
          name="mode"
          value="signup"
          variant="secondary"
          disabled={isPending}
        >
          Create account
        </Button>
      </div>
    </form>
  );
}
