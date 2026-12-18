"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { authenticate, type AuthState } from "./actions";

export type LoginMode = "login" | "signup";

const COPY = {
  login: {
    tab: "Log in",
    heading: "Welcome back",
    detail: "Open your almirah where you left it.",
    submit: "Log in",
  },
  signup: {
    tab: "Create account",
    heading: "Make your almirah",
    detail: "Free, and ready in a minute.",
    submit: "Create account",
  },
} as const;

export function LoginForm({
  initialState,
  initialMode,
  google,
}: {
  initialState: AuthState;
  initialMode: LoginMode;
  /** The Google button, when Google login is turned on. */
  google?: React.ReactNode;
}) {
  const [state, action, isPending] = useActionState(authenticate, initialState);
  const [mode, setMode] = useState<LoginMode>(initialMode);
  const copy = COPY[mode];

  return (
    <div>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-ink/8 p-1">
        {(["login", "signup"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => setMode(option)}
            className="min-h-10 cursor-pointer rounded-md font-semibold text-muted transition-colors hover:text-ink aria-pressed:bg-paper aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_#0c2f2b33]"
          >
            {COPY[option].tab}
          </button>
        ))}
      </div>

      <h2 className="mt-6 display text-2xl">{copy.heading}</h2>
      <p className="mt-1 text-muted">{copy.detail}</p>

      {google && (
        <>
          <div className="mt-5">{google}</div>
          <p className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">
            or with your email
          </p>
        </>
      )}

      <form action={action} className={`space-y-4 ${google ? "" : "mt-5"}`}>
        <input type="hidden" name="mode" value={mode} />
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
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={8}
          required
        />

        {mode === "login" && (
          <Link
            href="/forgot-password"
            className="inline-block text-muted underline underline-offset-4 hover:text-ink"
          >
            Forgot password?
          </Link>
        )}

        <div aria-live="polite">
          {state.error && <p className="text-berry">{state.error}</p>}
          {state.notice && <p className="text-leaf">{state.notice}</p>}
        </div>

        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Opening…" : copy.submit}
        </Button>
      </form>
    </div>
  );
}
