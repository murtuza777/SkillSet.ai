/**
 * Everything the guide says out loud. Every line is fixed, so a real voice can record it.
 * At most 9 words. What to do and why, never which answer is right. They fit to any kind of work: an app, an ad, a report.
 */
export interface GuideLine { by: 'scout' | 'sana'; text: string }
/** The hint comes when nobody does anything for a while. */
export interface Words { say: GuideLine; hint?: GuideLine }

export const LINES = {
  // The first minutes.
  hello: { say: { by: 'scout', text: 'Hi, I am Scout! Press Play. I help you.' }, hint: { by: 'scout', text: 'Press the yellow button. Then we start.' } },
  how: { say: { by: 'scout', text: 'This is the whole game. Ready? Press here.' }, hint: { by: 'scout', text: 'Press the yellow button. Then we start.' } },
  buy: { say: { by: 'scout', text: 'Is it really fixed? Buy one and see.' }, hint: { by: 'scout', text: 'Press the big button on the phone.' } },
  rain: { say: { by: 'scout', text: 'Ten dollars, that is right. Now pull this lever.' }, hint: { by: 'scout', text: 'This lever puts the code in two times.' } },
  rainBuy: { say: { by: 'scout', text: 'Now buy again. It should cost six dollars.' }, hint: { by: 'scout', text: 'Press the big button on the phone.' } },
  grab: { say: { by: 'scout', text: 'It was not fixed! Catch the bug!' }, hint: { by: 'scout', text: 'Quick, press the yellow button!' } },
  career: { say: { by: 'scout', text: 'Pick what you like. You can change it.' }, hint: { by: 'scout', text: 'Not sure? Take the last one.' } },
  level: { say: { by: 'scout', text: 'Never saw code? Take the first one.' }, hint: { by: 'scout', text: 'Plain words work for every job.' } },
  ring: { say: { by: 'scout', text: 'Your first call! Drive there and help.' }, hint: { by: 'scout', text: 'Press the yellow button. The van knows the way.' } },

  // In town.
  calls: { say: { by: 'scout', text: 'Somebody is calling! Tap a name to help.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },
  offer: { say: { by: 'scout', text: 'This is the job. Want it? Take it.' }, hint: { by: 'scout', text: 'Not this one? Then look at another door.' } },
  drive: { say: { by: 'scout', text: 'Steer with the arrows, or tap a name.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },
  thumb: { say: { by: 'scout', text: 'Steer with your thumb, or tap a name.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },
  choose: { say: { by: 'scout', text: 'Not sure where to go? Ask me here.' }, hint: { by: 'scout', text: 'Tap a name. The van knows the way.' } },

  // On every screen.
  listen: { say: { by: 'scout', text: 'Listen first. Tap the words to go faster.' } },
  next: { say: { by: 'scout', text: 'Yellow means: this comes next.' }, hint: { by: 'scout', text: 'Press the yellow button to go on.' } },
  why: { say: { by: 'scout', text: 'Say why. One short sentence is enough.' }, hint: { by: 'scout', text: 'What made you choose it? Write that.' } },
  nextJob: { say: { by: 'scout', text: 'All done! Go on when you like.' }, hint: { by: 'scout', text: 'In town somebody else needs you.' } },

  // A job with a hidden cause.
  ask: { say: { by: 'scout', text: 'Ask away! We robots only know what you know.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  askTwo: { say: { by: 'scout', text: 'Two people, two stories. Ask who really saw it.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  askAi: { say: { by: 'scout', text: 'Their own AI is very sure. Ask for facts.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  askMore: { say: { by: 'scout', text: 'One more question? A good fact saves time.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  askGo: { say: { by: 'scout', text: 'Heard enough? Then off to the studio.' }, hint: { by: 'scout', text: 'You can ask more, or go on here.' } },
  hunt: { say: { by: 'scout', text: 'This is the real thing. Make it go wrong!' }, hint: { by: 'scout', text: 'Press the big button. See what it does.' } },
  buttons: { say: { by: 'scout', text: 'That worked. Now try another button.' }, hint: { by: 'scout', text: 'Every button is another person or another moment.' } },
  lever: { say: { by: 'scout', text: 'Works today. Now change something. Pull a lever.' }, hint: { by: 'scout', text: 'Every lever is another day or another customer.' } },
  pressAgain: { say: { by: 'scout', text: 'And now? Press the big button again.' }, hint: { by: 'scout', text: 'You changed something. Does it still work?' } },
  knob: { say: { by: 'scout', text: 'You can tap a line on the phone, too.' }, hint: { by: 'scout', text: 'Tap a line. It changes what goes in.' } },
  other: { say: { by: 'scout', text: 'Still fine? Then try another lever.' }, hint: { by: 'scout', text: 'Which day would be strange? Try that.' } },
  scout: { say: { by: 'scout', text: 'Or send me! I find clues. Costs one bar.' }, hint: { by: 'scout', text: 'Tap something for me to read. I love reading.' } },
  clue: { say: { by: 'scout', text: 'It broke! But why? Send me, I find clues.' }, hint: { by: 'scout', text: 'Tap something for me to read. I love reading.' } },
  read: { say: { by: 'scout', text: 'I found this. Read it, then put it away.' }, hint: { by: 'scout', text: 'Read it? Press the button under the paper.' } },
  huntGo: { say: { by: 'scout', text: 'We know something now. Tell Quill about it.' }, hint: { by: 'scout', text: 'Press the yellow button. Quill is waiting.' } },
  brief: { say: { by: 'scout', text: 'Quill does the work. Hand over what you know.' }, hint: { by: 'scout', text: 'Tap a yellow note. Quill will catch it.' } },
  file: { say: { by: 'scout', text: 'White sheets are parts of the work. Add one.' }, hint: { by: 'scout', text: 'Which part could do this? Give Quill that one.' } },
  briefGo: { say: { by: 'scout', text: 'Enough papers? Press Go and Quill starts.' }, hint: { by: 'scout', text: 'You can add more papers, or press Go.' } },
  working: { say: { by: 'scout', text: 'Quill works now. After that, you check.' } },
  test: { say: { by: 'scout', text: 'Quill says fixed. Quill always says that. Try it!' }, hint: { by: 'scout', text: 'Do what broke it before. Does it hold now?' } },
  more: { say: { by: 'scout', text: 'Ledger can try more. What else could go wrong?' }, hint: { by: 'scout', text: 'Press here. Then pick something to try.' } },
  idea: { say: { by: 'scout', text: 'Pick one. What did Quill not think of?' }, hint: { by: 'scout', text: 'Tap one. Ledger tries it at once.' } },
  stuck: { say: { by: 'scout', text: 'Quill changed nothing. Send it back and say more.' } },
  back: { say: { by: 'scout', text: 'You found a hole! Send it back to Quill.' }, hint: { by: 'scout', text: 'Quill can try again. Press here.' } },
  ship: { say: { by: 'scout', text: 'Ship it means: now the client gets it. Sure?' }, hint: { by: 'scout', text: 'Try more, or ship it. It is your call.' } },
  order: { say: { by: 'scout', text: 'Quill builds exactly what you say. Word for word.' }, hint: { by: 'scout', text: 'Which plan would have stopped what you saw?' } },
  dark: { say: { by: 'sana', text: 'No power, no robots. Now it is only you.' }, hint: { by: 'sana', text: 'Tell the story from the start. What came first?' } },
  darkOn: { say: { by: 'sana', text: 'And what happens next? Pick one.' }, hint: { by: 'sana', text: 'Go one small step at a time.' } },
  showMe: { say: { by: 'sana', text: 'Stuck? That is fine. Let me show you.' } },
  point: { say: { by: 'sana', text: 'One of these steps went wrong. Which one?' }, hint: { by: 'sana', text: 'Which step would you change to stop it?' } },
  gap: { say: { by: 'sana', text: 'No robots. So you write the missing piece.' }, hint: { by: 'sana', text: 'A wrong try is fine. Write something.' } },
  hand: { say: { by: 'sana', text: 'No robots. Tonight you fix it by hand.' }, hint: { by: 'sana', text: 'A wrong try is fine. Write something.' } },
  tryCode: { say: { by: 'sana', text: 'Now try it. A wrong try is fine.' } },
  light: { say: { by: 'scout', text: 'What broke, and what Quill changed. Same thing?' }, hint: { by: 'scout', text: 'If they fit, ship it. If not, go back.' } },
  rollout: { say: { by: 'scout', text: 'Let a few people try it first.' }, hint: { by: 'scout', text: 'Few people means small trouble, if it breaks.' } },
  rolloutOn: { say: { by: 'scout', text: 'Look what they say. Then let in more.' }, hint: { by: 'scout', text: 'Is somebody unhappy? You can still pull it back.' } },
  decide: { say: { by: 'scout', text: 'No right answer here. What would you do?' }, hint: { by: 'scout', text: 'Think of the people it already happened to.' } },
  tell: { say: { by: 'scout', text: 'Pick lines that are true and easy to read.' }, hint: { by: 'scout', text: 'What would you want to know in their place?' } },
  throw: { say: { by: 'scout', text: 'Good letter? Fold it and throw it over.' }, hint: { by: 'scout', text: 'You can add a line, or throw it now.' } },
  month: { say: { by: 'scout', text: 'Now we wait one month. Did it hold?' } },
  jar: { say: { by: 'scout', text: 'Good fix? Then the bug is still in there.' }, hint: { by: 'scout', text: 'Open the jar and look.' } },
  marks: { say: { by: 'scout', text: 'Every mark is something you did. Tap a line.' } },

  // The front page of the Harbour Post.
  readers: { say: { by: 'scout', text: 'First find out who reads it. Send me!' }, hint: { by: 'scout', text: 'Tap what you want to know about the readers.' } },
  goal: { say: { by: 'scout', text: 'A page can do one thing well. Which one?' }, hint: { by: 'scout', text: 'What must a reader find in four seconds?' } },
  pick: { say: { by: 'scout', text: 'Take the page that helps your readers most.' }, hint: { by: 'scout', text: 'Not the prettiest. The one you can defend.' } },
  note: { say: { by: 'scout', text: 'Say what should change. Quill does it at once.' }, hint: { by: 'scout', text: 'Red marks show where readers get stuck.' } },
  because: { say: { by: 'scout', text: 'Write your reason now, before anybody judges it.' }, hint: { by: 'scout', text: 'Who are your readers? What do they need?' } },

  // The ad for the cinema.
  adAsk: { say: { by: 'scout', text: 'Ask him for facts. An ad needs true things.' }, hint: { by: 'scout', text: 'Tap a question, or type your own.' } },
  adBrief: { say: { by: 'scout', text: 'Who should come? And what may Quill tell them?' }, hint: { by: 'scout', text: 'Quill likes to fill gaps. Leave no gaps.' } },
  adFacts: { say: { by: 'scout', text: 'Tap what Quill may tell them. Then go on.' }, hint: { by: 'scout', text: 'What would make this reader come?' } },
  adDo: { say: { by: 'scout', text: 'What should they do now? Pick one thing.' } },
  adRule: { say: { by: 'scout', text: 'Quill likes to invent things. Give it one rule.' } },
  adChoose: { say: { by: 'scout', text: 'Which one would make your reader stop?' }, hint: { by: 'scout', text: 'Not the loudest. The one for your reader.' } },
  adCheck: { say: { by: 'scout', text: 'Read every line. Who told you that?' }, hint: { by: 'scout', text: 'Hold each line next to your papers.' } },
  adDecide: { say: { by: 'scout', text: 'His name is on it. What would you do?' }, hint: { by: 'scout', text: 'Think of the people in the cold room.' } },
  adBoard: { say: { by: 'scout', text: 'Now you write. Short, true, and big.' }, hint: { by: 'scout', text: 'No idea? Take one of these and change it.' } },
} satisfies Record<string, Words>;

export type LineId = keyof typeof LINES;
