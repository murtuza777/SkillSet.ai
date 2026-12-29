import type { Metadata } from "next";

import { AuthForm } from "@/components/auth-form";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "Sign in" };

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const { mode } = await searchParams;

  return (
    <div className="min-h-dvh px-4 py-3 sm:px-6">
      <SiteHeader />
      <main className="mx-auto max-w-md py-8 sm:py-14">
        <AuthForm initialMode={mode === "register" ? "register" : "login"} />
      </main>
    </div>
  );
}
