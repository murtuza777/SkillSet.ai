"use client";

import { sampleClass, sampleTalk } from "@/classroom/sample-class";
import { ClassSession } from "@/components/classroom/class-session";

export default function SampleClassPage() {
  return <ClassSession record={sampleClass} talk={sampleTalk} student="New kid" isGuest isSample />;
}
