"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useSession } from "@/hooks/use-session";
import { postJson } from "@/lib/api-client";

type Mode = "login" | "register";

const copy = {
  login: { title: "Welcome back", submit: "Sign in", other: "New here? Create an account" },
  register: { title: "Join the class", submit: "Create account", other: "Already have an account? Sign in" },
};

export function AuthForm({ initialMode }: { initialMode: Mode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [mode, setMode] = useState(initialMode);
  const submit = useMutation({
    mutationFn: (form: FormData) => postJson(`/auth/${mode}`, Object.fromEntries(form)),
    onSuccess: () => {
      queryClient.clear();
      router.push("/classes");
    },
  });
  const { title, submit: action, other } = copy[mode];

  return (
    <div className="border-2 border-ink bg-paper px-5 py-7 sm:px-8">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {mode === "register" && session?.user.status === "guest" ? (
        <p className="mt-1 text-ink-soft">The classes you attended as a guest come with you.</p>
      ) : null}
      <form
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit.mutate(new FormData(event.currentTarget));
        }}
      >
        {mode === "register" ? (
          <label className="block space-y-1.5">
            <span className="font-medium">What should the teacher call you?</span>
            <input name="displayName" className="field" required minLength={2} maxLength={40} autoComplete="given-name" />
          </label>
        ) : null}
        <label className="block space-y-1.5">
          <span className="font-medium">Email</span>
          <input name="email" type="email" className="field" required autoComplete="email" />
        </label>
        <label className="block space-y-1.5">
          <span className="font-medium">Password</span>
          <input
            name="password"
            type="password"
            className="field"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            aria-describedby={mode === "register" ? "password-hint" : undefined}
          />
          {mode === "register" ? (
            <span id="password-hint" className="text-sm text-ink-soft">
              At least 8 characters
            </span>
          ) : null}
        </label>
        {submit.error ? (
          <p role="alert" className="font-medium text-cross">
            {submit.error.message}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary w-full" disabled={submit.isPending}>
          {submit.isPending ? "One moment…" : action}
        </button>
      </form>
      <button
        type="button"
        className="mt-4 min-h-11 font-medium underline underline-offset-4"
        onClick={() => {
          submit.reset();
          setMode(mode === "login" ? "register" : "login");
        }}
      >
        {other}
      </button>
    </div>
  );
}
