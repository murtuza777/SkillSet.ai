import type { Metadata } from "next";

import { LiveSession } from "@/components/classroom/live-session";

export const metadata: Metadata = { title: "In class" };

export default async function ClassroomPage({ params }: PageProps<"/classroom/[id]">) {
  const { id } = await params;
  return <LiveSession key={id} id={id} />;
}
