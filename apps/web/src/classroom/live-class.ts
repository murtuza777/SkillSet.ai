import { apiRequest, postJson } from "@/lib/api-client";
import type { ClassDetail } from "@/types/api";

import type { TeacherId } from "./cast";
import type { AskedQuestion, ClassRecord, ClassTalk, Level, PassedNote } from "./types";

export const bookClass = (request: { topic: string; level: Level; teacher: TeacherId }) =>
  postJson<{ id: string }>("/classes", request);

export const openClass = async (id: string): Promise<ClassRecord> => {
  const detail = await apiRequest<ClassDetail>(`/classes/${id}`);

  return {
    plan: detail.plan,
    teacher: detail.teacher,
    topic: detail.topic,
    finished: detail.status === "finished",
    answers: detail.answers,
    questions: detail.messages.filter((message) => message.kind === "question"),
    notes: detail.messages.filter((message) => message.kind === "note"),
  };
};

/** Saving happens behind the lesson. If it fails, the class goes on and the report card is still right on screen. */
const inBackground = (request: Promise<unknown>) => {
  request.catch((error: unknown) => console.warn("Could not save", error));
};

export const talkInClass = (id: string): ClassTalk => ({
  ask: async (question, at) => (await postJson<AskedQuestion>(`/classes/${id}/questions`, { ...at, question })).reply,
  passNote: async (classmate, note, at) =>
    (await postJson<PassedNote>(`/classes/${id}/notes`, { ...at, classmate, note })).reply,
  saveAnswer: (part, choice) => inBackground(postJson(`/classes/${id}/answers`, { part, choice })),
  finish: () => inBackground(postJson(`/classes/${id}/finish`)),
});
