import type { Skin } from '../types';

/**
 * Marketing, and a colleague who disagrees. People say stop and still get letters,
 * because two lists write the same person in two ways. The quick fix cleans one list and forgets the other.
 */
export const NEWSLETTER: Skin = {
  id: 'newsletter', family: 'case', title: 'She said stop three times', hook: 'People leave the list. The letters keep coming', place: 'Big Toe Socks',
  client: { name: 'Kofi', job: 'writes the newsletter of a sock company', look: 'kofi' },
  hello: 'Hello! Kofi here, from Big Toe. We make socks.',
  worry: 'A lady said stop to our newsletter. Three times! Today she got another one. So she sent us a box. One old sock was in it.',
  thing: { one: 'letter', many: 'letters' }, who: { one: 'reader', many: 'readers' }, item: 'sock', price: 9, spots: ['', ''], spot: '', button: 'Send it',
  case: {
    field: 'marketing', size: 'mid', trap: 'one person, written in two ways', it: 'newsletter', people: 9000,
    ask: 'I think the mail computer is full of old letters. Can you empty it?',
    inputs: [{ key: 'web', label: 'Joined online' }, { key: 'shop', label: 'Joined in the shop' }, { key: 'left', label: 'Said stop' }],
    steps: [
      { name: 'collect', about: 'Puts both lists together', code: '// Step 1. People join online, or in the shop.\nexports.run = ({ web, shop, left }) => {\n  return { list: [...web, ...shop], left };\n};' },
      { name: 'leave-out', about: 'Takes out who said stop', code: '// Step 2. Who said stop gets no letter.\nexports.run = ({ list, left }) => {\n  const stays = (address) => !left.includes(address);\n  return { list: list.filter(stays) };\n};' },
      { name: 'names', about: 'Makes a name from the address', code: "// Step 3. \"bo@mail\" becomes \"Bo\".\nexports.run = ({ list }) => {\n  const name = (address) => address.trim().split('@')[0].toLowerCase();\n  return { to: list.map(name).map((one) => one[0].toUpperCase() + one.slice(1)) };\n};" },
      { name: 'send', about: 'Sends the letters', code: "// Step 4. Says who gets a letter today.\nexports.run = ({ to }) => {\n  if (!to.length) return 'Nobody gets a letter';\n  return `Letters for ${to.join(', ')}`;\n};" },
    ],
    broken: 'leave-out',
    right: {
      label: 'Write both lists in small letters, then compare', say: 'Done. Big or small letters, it is the same person now. On both lists.', plain: 'Ana and ana count as one person, on the list and on the stop list.', file: 'leave-out',
      code: '// Step 2. Who said stop gets no letter.\n// Ana and ana are the same person.\nexports.run = ({ list, left }) => {\n  const small = (address) => address.trim().toLowerCase();\n  const gone = left.map(small);\n  const stays = (address) => !gone.includes(small(address));\n  return { list: list.filter(stays) };\n};',
    },
    quick: {
      label: 'Write the names on our list in small letters', say: 'Fixed! No more big letters on our list. The lady is out.', plain: 'Every address on our list is made small before we look for it on the stop list.', file: 'leave-out',
      code: '// Step 2. Who said stop gets no letter.\nexports.run = ({ list, left }) => {\n  const stays = (address) => !left.includes(address.toLowerCase());\n  return { list: list.filter(stays) };\n};',
    },
    over: {
      label: 'Write only to people who joined online', say: 'Done. The tablet in the shop can not hurt anybody now.', plain: 'People who joined in the shop get no letters any more.', file: 'collect',
      code: '// Step 1. Only people who joined online.\nexports.run = ({ web, left }) => {\n  return { list: [...web], left };\n};',
    },
    tries: [
      { label: 'Ana joined in the shop. She said stop at home', input: { web: ['bo@mail', 'cem@mail'], shop: ['Ana@mail'], left: ['ana@mail'] }, want: 'Letters for Bo, Cem', ifFails: 'The lady got a fourth letter. She sent back the other sock.', share: 4 },
      { label: 'A normal week. Cem said stop', input: { web: ['bo@mail', 'cem@mail'], shop: ['Ana@mail'], left: ['cem@mail'] }, want: 'Letters for Bo, Ana', ifFails: 'The wrong people got letters, all month long.', share: 55 },
      { label: 'Bo said stop on the tablet in the shop', input: { web: ['bo@mail', 'cem@mail'], shop: ['Ana@mail'], left: ['Bo@mail'] }, want: 'Letters for Cem, Ana', ifFails: 'Everybody who said stop in the shop still got letters. They came back to the shop to say it louder.', share: 7 },
      { label: 'Nobody said stop', input: { web: ['bo@mail', 'cem@mail'], shop: ['Ana@mail'], left: [] }, want: 'Letters for Bo, Cem, Ana', ifFails: 'People who love socks heard nothing about socks.', share: 30 },
      { label: 'Mo writes everything in big letters', input: { web: ['bo@mail'], shop: ['MO@MAIL'], left: ['mo@mail'] }, want: 'Letters for Bo', ifFails: 'Mo said stop, and Mo got a letter. He answered in big letters.', share: 2 },
      { label: 'Dee says stop in big letters', input: { web: ['bo@mail', 'dee@mail'], shop: ['Ana@mail'], left: ['DEE@MAIL'] }, want: 'Letters for Bo, Ana', ifFails: 'Dee shouted stop, and the letters kept coming.', share: 3 },
      { label: 'There is a space in front of the name', input: { web: ['bo@mail', 'cem@mail'], shop: ['Ana@mail'], left: [' ana@mail'] }, want: 'Letters for Bo, Cem', ifFails: 'One slip of the finger, and a stop did not count.', share: 2 },
      { label: 'Everybody says stop', input: { web: ['bo@mail'], shop: ['Ana@mail'], left: ['ana@mail', 'bo@mail'] }, want: 'Nobody gets a letter', ifFails: 'All of them had said stop. Some still got a letter.', share: 1 },
    ],
    guess: 'Kofi thinks the mail computer is full of old letters.',
    story: 'Since March people can also join on a tablet in the shop.',
    clue: 'On the list she is Ana, with a big A. On the stop list she is ana, with a small a. The step says: two people.',
    questions: [
      { label: 'How do people get on the list?', say: 'Online. And since March there is a tablet in the shop! People type with one finger. It is very sweet.', words: ['join', 'list', 'sign', 'where', 'how', 'tablet', 'shop'] },
      { label: 'Who still gets letters?', say: 'Not everybody. Most people say stop, and it stops. That is what drives me crazy.', words: ['who', 'which', 'everybody', 'people', 'all'] },
      { label: 'What happens when I say stop?', say: 'You type your address, and a sad sock waves goodbye. I drew the sock.', words: ['stop', 'leave', 'happens', 'button'] },
      { label: 'What have you tried?', say: 'I took her off the list by hand. Now 340 more people have written to me. I have only two hands.', words: ['tried', 'try', 'already', 'done'] },
    ],
    scout: [
      { label: 'Put the two lists side by side', report: 'She is on both lists. On the list with a big A. On the stop list with a small one. For the step these are two people.', rows: [['The list', 'Ana@mail'], ['Said stop', 'ana@mail'], ['Same person?', 'wrong']] },
      { label: 'Try the tablet in the shop', report: 'The tablet makes the first letter big, all by itself. Nobody asked it to. I also joined. I like socks now.' },
      { label: 'Look for old letters', report: 'The mail computer is empty. No old letters. It was very happy that somebody came to visit.' },
    ],
    chain: ['Ana joins the list on the tablet in the shop', 'The tablet writes Ana, with a big A', 'At home she says stop and types ana, all small', 'The step looks for Ana on the stop list and finds only ana', 'Ana stays on the list and gets the letter'],
    breaksAt: 3,
    gap: { answer: 'left.map(small)', hint: 'The list gets small letters. People also type on the stop list. What has to happen to that one?' },
    tell: { cause: 'The computer thought that Ana and ana are two people. One said stop, and the other one still got letters.', fix: 'Big and small letters are the same now, on both lists. Who says stop is out.', jargon: 'The opt-out join was case sensitive, so the suppression keys did not match.', blame: 'Your mail computer was full of old letters.' },
    decision: {
      situation: '340 people said stop and still got letters.',
      choices: [
        { label: 'Write to all 340 and say sorry', later: 'Most people were nice about it. 26 wrote back: "This is one more letter."' },
        { label: 'Leave them alone, and say nothing', later: 'It was quiet. Then somebody asked Kofi in the shop if he had known. He had to say yes.' },
        { label: 'Say sorry on the website, for everybody', later: 'Hardly anybody read it. But 200 new people did, and they asked: what did you do?' },
      ],
    },
    other: { name: 'Ines', job: 'runs the shops of Big Toe', look: 'ines', ai: false, says: 'No, Kofi. People forget to press the last button. It is always the people.' },
    senior: 'Both lists were right. They only wrote the same person in two ways. It happens whenever two lists meet: a big letter, a space, a second name. So ask how each list was typed, and clean both sides before you compare. Clean only one side, and the problem moves to the other one.',
    allGood: 'Who said stop heard nothing more. The lady with the sock came to the shop and bought a new pair.',
  },
};
