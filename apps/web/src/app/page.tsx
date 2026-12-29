import Link from "next/link";

import { classmateIds, classmates } from "@/classroom/cast";
import { EnrolRoom } from "@/components/classroom/enrol-room";
import { Portrait } from "@/components/classroom/person";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { topic } = await searchParams;

  return (
    <main>
      <EnrolRoom initialTopic={typeof topic === "string" ? topic.slice(0, 160) : ""} />

      <section className="bg-paper px-4 py-16 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="max-w-xl text-3xl leading-tight font-semibold text-balance sm:text-4xl">
              Your classmates are made up. What they ask is the useful part.
            </h2>
            <Link href="/classroom/sample" className="btn btn-primary">
              Sit in on a sample class
            </Link>
          </div>
          <ul className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2">
            {classmateIds.map((id) => (
              <li key={id} className="flex items-end gap-5">
                <Portrait id={id} mood={id === "kabir" ? "laughing" : id === "mei" ? "thinking" : "calm"} className="w-28 shrink-0 sm:w-32" />
                <div className="pb-1">
                  <h3 className="text-lg font-semibold">{classmates[id].name}</h3>
                  <p className="font-hand text-lg leading-snug" style={{ color: classmates[id].ink }}>
                    {classmates[id].job}
                  </p>
                  <p className="mt-1 text-ink-soft">{classmates[id].bio}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ruled px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl pl-10">
          <h2 className="text-2xl leading-8 font-semibold">How a class goes</h2>
          <div className="mt-8 space-y-8 text-lg leading-8">
            <p>
              Each class has three short parts and takes about five minutes. Raise your hand whenever you like; the teacher stops
              and answers you.
            </p>
            <p>After each part you get called on, and everyone turns around to look. Get it wrong and the teacher explains why on the spot.</p>
            <p>When the bell rings you get a report card, your notes, and an idea for the next class.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
