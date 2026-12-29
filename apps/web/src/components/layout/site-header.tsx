"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useSession } from "@/hooks/use-session";
import { postJson } from "@/lib/api-client";

export function SiteHeader() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const signOut = useMutation({
    mutationFn: () => postJson("/auth/logout"),
    onSuccess: () => {
      queryClient.clear();
      router.push("/");
    },
  });
  const link = "flex min-h-11 items-center rounded-lg px-3 font-medium hover:bg-paper/60";

  return (
    <header className="flex items-center justify-between gap-3">
      <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-semibold">
        <Image src="/logo.png" alt="" width={480} height={398} className="h-9 w-auto" priority />
        SkillSet
      </Link>
      <nav className="-mr-3 flex items-center">
        {session ? (
          <Link href="/classes" className={link}>
            My classes
          </Link>
        ) : null}
        {session?.user.status === "active" ? (
          <button type="button" className={link} disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            Sign out
          </button>
        ) : (
          <Link href="/auth" className={link}>
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}
