"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";

import { openClass, talkInClass } from "@/classroom/live-class";
import { useSession } from "@/hooks/use-session";

import { ClassSession } from "./class-session";

export function LiveSession({ id }: { id: string }) {
  const talk = useMemo(() => talkInClass(id), [id]);
  const { data: session } = useSession();
  const record = useQuery({
    queryKey: ["class", id],
    queryFn: () => openClass(id),
    retry: false,
    // The session keeps its own state from here on.
    staleTime: Infinity,
    gcTime: 0,
  });

  if (record.isError) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <div className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold">This classroom is empty</h1>
          <p>The class does not exist, or it belongs to another account.</p>
          <div className="flex justify-center gap-2">
            <Link href="/auth" className="btn">
              Sign in
            </Link>
            <Link href="/" className="btn btn-primary">
              Start a new class
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!record.data || session === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center" role="status">
        Opening the door…
      </main>
    );
  }

  return (
    <ClassSession
      record={record.data}
      talk={talk}
      student={session?.profile.displayName ?? "New kid"}
      isGuest={session?.user.status !== "active"}
    />
  );
}
