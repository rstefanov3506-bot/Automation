"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../actions";

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none focus:border-accent";

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1.5">
        <span className="text-sm text-muted">Парола</span>
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-sm text-muted">Код от приложението (6 цифри)</span>
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          className={`${field} font-mono tracking-[0.3em]`}
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-accent">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-accent px-6 py-3 font-semibold text-accent-contrast disabled:opacity-60"
      >
        {pending ? "Проверка..." : "Вход"}
      </button>
    </form>
  );
}
