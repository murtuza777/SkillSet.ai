import { z } from 'zod';

import { classmateIds } from './cast';

export const PART_COUNT = 3;
const OPTION_COUNT = 4;

const text = (max: number) => z.string().trim().min(1).max(max);

/** Models sometimes write a speaker's name the way a person would: "Kabir", "Teacher". */
const speaker = <const Id extends string>(ids: readonly Id[]) =>
  z.preprocess((value) => (typeof value === 'string' ? value.trim().toLowerCase() : value), z.enum(ids));

const outlineFields = z.object({
  teachable: z.boolean().describe('false only if teaching this would help someone cause serious harm, or it is not a topic at all'),
  title: text(80),
  parts: z
    .array(
      z.object({
        heading: text(60),
        idea: text(400).describe('The one idea this part teaches, in one or two sentences'),
      }),
    )
    .max(PART_COUNT),
  takeaways: z.array(text(200)).max(5),
  next: z.array(text(80)).max(3).describe('Two or three topics that make sense as the next class'),
});

/** An unteachable topic comes back with nothing in it; a real class has to be complete. */
export const outlineSchema = outlineFields.refine(
  (outline) => !outline.teachable || (outline.parts.length === PART_COUNT && outline.takeaways.length > 0),
  `A class needs ${PART_COUNT} parts and at least one takeaway`,
);

const beatSchema = z.object({
  who: speaker(['teacher', ...classmateIds]),
  say: text(600),
  board: z.string().trim().max(140).nullish().describe('A short line the teacher writes on the board while saying this'),
});

export const partSchema = z.object({
  beats: z.array(beatSchema).min(5).max(14),
  check: z.object({
    question: text(300),
    options: z.array(text(160)).length(OPTION_COUNT),
    answer: z.number().int().min(0).max(OPTION_COUNT - 1).describe('Index of the correct option, starting at 0'),
    why: text(400),
  }),
});

export const answerSchema = z.object({
  answer: text(700),
  board: z.string().trim().max(140).nullish(),
  reaction: z
    .object({ who: z.enum(classmateIds), say: text(240) })
    .nullish()
    .describe('Optional one-line reaction from a classmate'),
});

export type Outline = z.output<typeof outlineSchema>;
export type LessonPart = z.output<typeof partSchema> & { heading: string };
export type TeacherAnswer = z.output<typeof answerSchema>;

export interface ClassPlan {
  title: string;
  parts: LessonPart[];
  takeaways: string[];
  next: string[];
}

/** Models put the right answer first far too often, so the options get reshuffled. */
export const shuffleCheck = (
  check: LessonPart['check'],
  random: () => number = Math.random,
): LessonPart['check'] => {
  const order = check.options.map((_, index) => index);

  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }

  return {
    ...check,
    options: order.map((index) => check.options[index]),
    answer: order.indexOf(check.answer),
  };
};
