import type { FieldId } from '@/game/fields';

/**
 * Everything the guide says out loud. Every line is fixed, so a real voice can record it.
 * At most 9 words. What to do and why, never which answer is right.
 */
export interface GuideLine { by: 'scout' | 'sana'; text: string }
export interface Words { say: GuideLine; hint?: GuideLine }
/** Some work needs other words: a report is not an app. */
export type Lines = Words & { in?: Partial<Record<FieldId, Words>> };

export const LINES = {
  // In town.
  drive: { say: { by: 'scout', text: 'Steer with the arrows, or tap a name.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },
  thumb: { say: { by: 'scout', text: 'Steer with your thumb, or tap a name.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },
  choose: { say: { by: 'scout', text: 'Not sure where to go? Ask me here.' } },

  // A job with a hidden cause: apps and numbers.
  ask: { say: { by: 'scout', text: 'Ask away! We robots only know what you know.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  askGo: { say: { by: 'scout', text: 'Heard enough? Then off to the studio.' } },
  hunt: {
    say: { by: 'scout', text: 'This is the real app. Make it go wrong!' }, hint: { by: 'scout', text: 'Press the big button. Then pull a lever.' },
    in: { business: { say: { by: 'scout', text: 'This makes the report. Make it go wrong!' }, hint: { by: 'scout', text: 'Pull one lever. Then make the report.' } } },
  },
  scout: { say: { by: 'scout', text: 'Or send me! I find clues. Costs one bar.' }, hint: { by: 'scout', text: 'Tap something for me to read. I love reading.' } },
  huntGo: { say: { by: 'scout', text: 'We know something now. Tell Quill about it.' } },
  brief: { say: { by: 'scout', text: 'Quill does the work. Hand over what you know.' }, hint: { by: 'scout', text: 'Tap a yellow note. Quill will catch it.' } },
  file: {
    say: { by: 'scout', text: 'White sheets are parts of the app. Add one.' }, hint: { by: 'scout', text: 'Which part could do this? Give Quill that one.' },
    in: { business: { say: { by: 'scout', text: 'White sheets are steps of the report. Add one.' }, hint: { by: 'scout', text: 'Which step could do this? Give Quill that one.' } } },
  },
  briefGo: { say: { by: 'scout', text: 'Enough papers? Press Go and Quill starts.' } },
  test: { say: { by: 'scout', text: 'Quill says fixed. Quill always says that. Try it!' }, hint: { by: 'scout', text: 'Do what broke it before. Does it hold now?' } },
  more: { say: { by: 'scout', text: 'Ledger can try more. What else could go wrong?' } },
  stuck: { say: { by: 'scout', text: 'Quill changed nothing. Send it back and say more.' } },
  back: { say: { by: 'scout', text: 'You found a hole! Send it back to Quill.' } },
  ship: { say: { by: 'scout', text: 'Ship it means: now the client gets it. Sure?' } },
  order: { say: { by: 'scout', text: 'Quill builds exactly what you say. Word for word.' }, hint: { by: 'scout', text: 'Which plan would have stopped what you saw?' } },
  dark: { say: { by: 'sana', text: 'No power, no robots. Now it is only you.' }, hint: { by: 'sana', text: 'Tell the story from the start. What came first?' } },
  point: { say: { by: 'sana', text: 'One of these steps went wrong. Which one?' }, hint: { by: 'sana', text: 'Which step would you change to stop it?' } },
  gap: { say: { by: 'sana', text: 'No robots. So you write the missing piece.' }, hint: { by: 'sana', text: 'A wrong try is fine. Write something.' } },
  hand: { say: { by: 'sana', text: 'No robots. Tonight you fix it by hand.' } },
  light: { say: { by: 'scout', text: 'What broke, and what Quill changed. Same thing?' }, hint: { by: 'scout', text: 'If they fit, ship it. If not, go back.' } },
  decide: { say: { by: 'scout', text: 'No right answer here. What would you do?' }, hint: { by: 'scout', text: 'Think of the people it already happened to.' } },
  tell: { say: { by: 'scout', text: 'Pick lines that are true and easy to read.' }, hint: { by: 'scout', text: 'What would you want to know in their place?' } },
  jar: { say: { by: 'scout', text: 'Good fix? Then the bug is still in there.' } },
  marks: { say: { by: 'scout', text: 'Every mark is something you did. Tap a line.' } },

  // The front page of the Harbour Post.
  readers: { say: { by: 'scout', text: 'First find out who reads it. Send me!' }, hint: { by: 'scout', text: 'Tap what you want to know about the readers.' } },
  goal: { say: { by: 'scout', text: 'A page can do one thing well. Which one?' }, hint: { by: 'scout', text: 'What must a reader find in four seconds?' } },
  pick: { say: { by: 'scout', text: 'Take the page that helps your readers most.' }, hint: { by: 'scout', text: 'Not the prettiest. The one you can defend.' } },
  note: { say: { by: 'scout', text: 'Say what should change. Quill does it at once.' }, hint: { by: 'scout', text: 'Red marks show where readers get stuck.' } },
  because: { say: { by: 'scout', text: 'Write your reason now, before anybody judges it.' } },

  // The ad for the cinema.
  adAsk: { say: { by: 'scout', text: 'Ask him for facts. An ad needs true things.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  adBrief: { say: { by: 'scout', text: 'Who should come? And what may Quill tell them?' }, hint: { by: 'scout', text: 'Quill likes to fill gaps. Leave no gaps.' } },
  adChoose: { say: { by: 'scout', text: 'Which one would make your reader stop?' }, hint: { by: 'scout', text: 'Not the loudest. The one for your reader.' } },
  adCheck: { say: { by: 'scout', text: 'Read every line. Who told you that?' }, hint: { by: 'scout', text: 'Hold each line next to your papers.' } },
  adDecide: { say: { by: 'scout', text: 'His name is on it. What would you do?' } },
} satisfies Record<string, Lines>;

export type LineId = keyof typeof LINES;
