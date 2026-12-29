"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { teachers } from "@/classroom/cast";
import { Portrait } from "@/components/classroom/person";
import { SiteHeader } from "@/components/layout/site-header";
import { useSession } from "@/hooks/use-session";
import { ApiError, apiRequest } from "@/lib/api-client";
import type { ClassList, ClassSummary } from "@/types/api";

const PARTS = 3;

const progress = ({ status, correct, answered }: ClassSummary) =>
  status === "finished" ? `${correct} of ${PARTS} right` : answered === 0 ? "Not started" : `Stopped after part ${answered}`;

export default function ClassesPage() {
  const { data: session } = useSession();
  const list = useQuery({ queryKey: ["classes"], queryFn: () => apiRequest<ClassList>("/classes"), retry: false, staleTime: 0 });
  const signedOut = list.error instanceof ApiError && list.error.status === 401;

  return (
    <div className="min-h-dvh px-4 py-3 sm:px-6">
      <SiteHeader />
      <main className="mx-auto max-w-3xl py-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">My classes</h1>
            {list.data ? (
              <p className="mt-1 text-ink-soft">
                {list.data.today.used} of {list.data.today.limit} {list.data.today.limit === 1 ? "class" : "classes"} used in the last 24 hours
              </p>
            ) : null}
          </div>
          <Link href="/" className="btn btn-primary">
            New class
          </Link>
        </div>

        {session?.user.status === "guest" && list.data?.classes.length ? (
          <p className="mt-6 rounded-xl border-2 border-ink bg-[#fff6d6] px-4 py-3">
            You are here as a guest, so these classes disappear in a week.{" "}
            <Link href="/auth?mode=register" className="font-medium underline underline-offset-4">
              Create an account to keep them
            </Link>
          </p>
        ) : null}

        {list.isPending ? (
          <p className="mt-10" role="status">
            Looking through your desk…
          </p>
        ) : signedOut ? (
          <p className="mt-10">
            <Link href="/auth" className="font-medium underline underline-offset-4">
              Sign in
            </Link>{" "}
            to see the classes you attended.
          </p>
        ) : list.error ? (
          <p role="alert" className="mt-10">
            {list.error.message}
          </p>
        ) : list.data.classes.length === 0 ? (
          <p className="mt-10">Nothing here yet. Your first report card will be.</p>
        ) : (
          <ul className="mt-8 divide-y-2 divide-ink border-2 border-ink bg-paper">
            {list.data.classes.map((entry) => (
              <li key={entry.id}>
                <Link href={`/classroom/${entry.id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-[#eef5fa] sm:px-6">
                  <Portrait id={entry.teacher} className="w-14 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-balance">{entry.title}</span>
                    <span className="block text-ink-soft">
                      {teachers[entry.teacher].name}, {new Date(entry.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                    </span>
                    <span className="block sm:hidden">{progress(entry)}</span>
                  </span>
                  <span className="hidden shrink-0 sm:block">{progress(entry)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
