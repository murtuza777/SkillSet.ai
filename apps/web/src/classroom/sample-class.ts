import type { ClassmateId } from "./cast";
import type { ClassRecord, ClassTalk, TeacherAnswer } from "./types";

/** A finished class anyone can sit in on: no account, no AI, no cost. */
export const sampleClass: ClassRecord = {
  topic: "Compound interest",
  teacher: "rao",
  finished: false,
  answers: [],
  questions: [],
  notes: [],
  plan: {
    title: "Why money grows faster the longer you leave it alone",
    parts: [
      {
        heading: "Interest on your interest",
        beats: [
          { who: "teacher", say: "My grandmother kept her savings in a biscuit tin for forty years. Very safe. When we opened it, there was exactly what she had put in, and a biscuit." },
          { who: "teacher", say: "Now suppose she had put $1,000 in an account that pays 10% a year. After one year the bank adds $100.", board: "Year 1:  1,000 + 100 = 1,100" },
          { who: "tunde", say: "So it's $100 every year? After two years she'd have $1,200?" },
          { who: "teacher", say: "Lovely, that is what almost everyone thinks. But in year two the 10% is taken on $1,100, not on $1,000. So she gets $110.", board: "Year 2:  1,100 + 110 = 1,210" },
          { who: "teacher", say: "That extra $10 is interest on her interest. The next year it happens to an even bigger pile.", board: "Year 3:  1,210 + 121 = 1,331" },
          { who: "kabir", say: "So the money has kids, and then the kids have kids. And nobody ever moves out." },
          { who: "teacher", say: "Accurate, and a little sad. Each year you multiply by 1.10, and you keep doing it. That is all compounding is.", board: "after n years:  start × 1.10ⁿ" },
        ],
        check: {
          question: "You put $2,000 in at 10% a year and don't touch it. What do you have after two years?",
          options: ["$2,200", "$2,400", "$2,420", "$4,000"],
          answer: 2,
          why: "Year one takes you to $2,200. Year two adds 10% of that, $220, not $200 again. So $2,420.",
        },
      },
      {
        heading: "How long until it doubles?",
        beats: [
          { who: "teacher", say: "Here is a party trick. Take 72 and divide it by the yearly rate. That is roughly how many years your money takes to double.", board: "years to double ≈ 72 ÷ rate" },
          { who: "teacher", say: "At 8% a year: 72 divided by 8 is 9. Every nine years, double.", board: "8%  →  72 ÷ 8 = 9 years" },
          { who: "mei", say: "Give me a real one. If I start at 25 instead of 35, does ten years really matter?" },
          { who: "teacher", say: "Put $1,000 in once, at 8%, and leave it until you are 65. Starting at 35 it becomes about $10,000. Starting at 25, about $21,700.", board: "35 → 65: ~10,000    25 → 65: ~21,700" },
          { who: "teacher", say: "Same thousand dollars. The ten extra years add more than the other thirty did, because every later doubling builds on them." },
          { who: "zoya", say: "But prices go up as well. So shouldn't we subtract inflation from the 8%?" },
          { who: "teacher", say: "You should. With 3% inflation, think of 8% as roughly 5% in today's money. It still doubles, just about every fourteen years.", board: "8% − 3% inflation ≈ 5% real" },
        ],
        check: {
          question: "Your savings earn 6% a year. Roughly how long until they double?",
          options: ["About 6 years", "About 12 years", "About 17 years", "About 36 years"],
          answer: 1,
          why: "72 divided by 6 is 12. About 17 years is what you get if you forget compounding and just divide 100 by 6.",
        },
      },
      {
        heading: "When it works against you",
        beats: [
          { who: "teacher", say: "Compounding does not care whose side it is on. A credit card charging 3% a month runs on the same maths." },
          { who: "teacher", say: "3% a month is about 36% a year before compounding. Use the trick: 72 divided by 36 is 2.", board: "36%  →  72 ÷ 36 = 2 years" },
          { who: "tunde", say: "Wait. If I owe $1,000 and pay nothing, I owe $2,000 in two years?" },
          { who: "teacher", say: "Just over $2,000, yes, and that is before any late fees. Now the money's kids are living in your house.", board: "1,000 owed  →  ~2,000 in 2 years" },
          { who: "kabir", say: "I would like to give the kids back." },
          { who: "teacher", say: "Then pay the card first. Clearing a 36% debt is like earning 36%, guaranteed. No savings account offers that.", board: "expensive debt first, then save" },
        ],
        check: {
          question: "You have a spare $500, a card debt at 36% and a savings account at 5%. What does the maths say?",
          options: [
            "Save it, because savings compound",
            "Split it evenly to be safe",
            "Keep it in cash until rates change",
            "Pay down the card",
          ],
          answer: 3,
          why: "Both compound, but the debt grows about seven times faster than the savings. Every dollar off the card saves you more than it could earn.",
        },
      },
    ],
    takeaways: [
      "Compounding means earning on what you already earned, not just on what you put in.",
      "72 divided by the yearly rate is roughly how many years it takes to double.",
      "Time does most of the work, so starting early beats starting big.",
      "Debt compounds too. Clear the expensive kind before you save.",
    ],
    next: ["What inflation really does to a salary", "How index funds work", "How banks make money"],
  },
};

const questions: Array<Array<{ ask: string; reply: TeacherAnswer }>> = [
  [
    {
      ask: "What if I take the interest out every year?",
      reply: {
        answer: "Then you get $100 every year and the pile stays at $1,000. Perfectly fine, but nothing compounds. That is called simple interest.",
        board: "take it out → simple interest",
        reaction: null,
      },
    },
  ],
  [
    {
      ask: "Why 72? Where does it come from?",
      reply: {
        answer: "The exact number is closer to 69, from the logarithm of 2. People use 72 because it is a little better at everyday rates, and it divides neatly by 2, 3, 4, 6, 8, 9 and 12.",
        board: "ln 2 ≈ 0.693",
        reaction: { who: "zoya", say: "I was going to say that." },
      },
    },
    {
      ask: "Does anyone actually pay 8%?",
      reply: {
        answer: "Not a normal savings account. It is the sort of long-run average people quote for broad stock markets, and it comes with years that go sharply down. Treat it as an example, not a promise.",
        board: null,
        reaction: { who: "mei", say: "Thank you. That was going to bother me all day." },
      },
    },
  ],
  [
    {
      ask: "What about a mortgage? Should I rush to pay that?",
      reply: {
        answer: "Compare the rates. If the mortgage costs less than your savings earn after tax, the maths favours saving. If it costs more, it favours paying down. How well you sleep counts as well.",
        board: "compare the two rates",
        reaction: null,
      },
    },
  ],
];

/** What the "I'm lost" button gets you in each part. */
const simpler: TeacherAnswer[] = [
  {
    answer: "Think of a snowball rolling downhill. Every turn picks up snow, and a bigger ball picks up more snow each turn. Your money is the ball and the interest is the snow.",
    board: "bigger pile → bigger 10%",
    reaction: { who: "kabir", say: "So the tin was a snowball in a freezer. Got it." },
  },
  {
    answer: "Forget the formula for a moment. Money that grows 8% a year is twice as big after nine years. Leave it another nine and it is four times as big. Each wait is the same length, but each jump is bigger.",
    board: "1 → 2 → 4 → 8  (9 years each)",
    reaction: { who: "tunde", say: "Same wait, bigger jump. Okay, that I can remember." },
  },
  {
    answer: "It is the same snowball, only this time it is rolling towards you. The longer you leave it, the faster it grows, so you want to stop the biggest one first.",
    board: "stop the biggest snowball first",
    reaction: { who: "mei", say: "That is a much scarier snowball." },
  },
];

const notes: Record<ClassmateId, Array<{ note: string; reply: string }>> = {
  zoya: [
    { note: "did you really read ahead?", reply: "two chapters. it gets good when inflation shows up." },
    { note: "can I copy your notes?", reply: "you have your own notebook. it literally writes itself." },
  ],
  kabir: [
    { note: "what was in the biscuit tin?", reply: "forty years of regret and one custard cream" },
    { note: "lend me $5?", reply: "sure. 36% a year. my kids need shoes." },
  ],
  tunde: [
    { note: "I didn't get it either", reply: "ok good. i thought it was just me. ask, then we BOTH know" },
    { note: "good question btw", reply: "thanks, my heart was going 200 bpm" },
  ],
  mei: [
    { note: "will you actually use this?", reply: "already checked my card. it's 34.9%. i'm paying it tonight." },
    { note: "is this on the test?", reply: "it's on your bank statement." },
  ],
};

const afterAPause = <T>(value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), 900));

export const sampleTalk: ClassTalk = {
  ask: (question, { part }) => {
    const prepared = questions[part].find(({ ask }) => ask === question);
    return afterAPause(prepared?.reply ?? simpler[part]);
  },
  passNote: (classmate, note) => {
    const prepared = notes[classmate].find((entry) => entry.note === note) ?? notes[classmate][0];
    return afterAPause(prepared.reply);
  },
  saveAnswer: () => {},
  finish: () => {},
  prompts: {
    questions: (part) => questions[part].map(({ ask }) => ask),
    notes: (classmate) => notes[classmate].map(({ note }) => note),
  },
};
