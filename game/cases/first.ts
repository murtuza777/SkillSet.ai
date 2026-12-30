import type { Skin } from '../types';

/**
 * The first forty seconds of the game. Small enough to see through at once:
 * a code for four dollars off, used again and again, until the shop pays you.
 */
export const FIRST: Skin = {
  id: 'first', family: 'case', title: 'The shop that pays you', hook: 'A discount code with no end', place: 'Drip & Sons',
  client: { name: 'Omar', job: 'sells umbrellas', look: 'omar' },
  hello: 'Hello? Omar here, from Drip and Sons. Umbrellas.',
  worry: 'A man bought an umbrella tonight. He paid nothing. My shop gave him two dollars on top!',
  thing: { one: 'order', many: 'orders' }, who: { one: 'customer', many: 'customers' }, item: 'umbrella', price: 10, spots: ['', ''], spot: '', button: 'Buy it',
  case: {
    field: 'code', size: 'shop', trap: 'a discount without an end', it: 'app', people: 60,
    ask: 'Somebody broke into my computer, I am sure. Can you stop him?',
    inputs: [{ key: 'price', label: 'Umbrella, dollars' }, { key: 'codes', label: 'Code RAIN, times used' }],
    steps: [
      { name: 'basket.js', about: 'What is in the basket', code: "// Step 1. Adds up the basket.\nexports.run = ({ price, codes }) => {\n  return { total: price, codes };\n};" },
      { name: 'discount.js', about: 'Takes the discount off', code: "// Step 2. Every code RAIN takes 4 dollars off.\nexports.run = ({ total, codes }) => {\n  const off = codes * 4;\n  return { total: total - off };\n};" },
      { name: 'pay.js', about: 'Says what you pay', code: "// Step 3. Says what you pay.\nexports.run = ({ total }) => {\n  if (total < 0) return `We pay you $${-total}`;\n  return `You pay $${total}`;\n};" },
    ],
    broken: 'discount.js',
    right: {
      label: 'Count the code only once for each order', say: 'Done. The code RAIN now counts one time for each order.', plain: 'However often you type the code, 4 dollars come off once.', file: 'discount.js',
      code: "// Step 2. The code RAIN takes 4 dollars off, once.\nexports.run = ({ total, codes }) => {\n  const off = Math.min(codes, 1) * 4;\n  return { total: Math.max(0, total - off) };\n};",
    },
    quick: {
      label: 'If the price goes under zero, count the code once', say: 'Fixed! Nobody gets money back now.', plain: 'If the discount is bigger than the price, only 4 dollars come off.', file: 'discount.js',
      code: "// Step 2. Every code RAIN takes 4 dollars off.\nexports.run = ({ total, codes }) => {\n  let off = codes * 4;\n  if (off > total) off = 4;\n  return { total: Math.max(0, total - off) };\n};",
    },
    over: {
      label: 'Switch the code off', say: 'Done. The code RAIN does nothing now.', plain: 'Nobody gets a discount any more.', file: 'discount.js',
      code: "// Step 2. No discount.\nexports.run = ({ total }) => {\n  return { total };\n};",
    },
    tries: [
      { label: 'The code RAIN, three times', input: { price: 10, codes: 3 }, want: 'You pay $6', ifFails: 'People told their friends. On Friday 40 umbrellas left the shop for almost nothing.', share: 6 },
      { label: 'No code at all', input: { price: 10, codes: 0 }, want: 'You pay $10', ifFails: 'People without a code paid the wrong price.', share: 60 },
      { label: 'The code RAIN, two times', input: { price: 10, codes: 2 }, want: 'You pay $6', ifFails: 'Some people typed the code twice and paid two dollars for an umbrella.', share: 9 },
      { label: 'The code RAIN, once', input: { price: 10, codes: 1 }, want: 'You pay $6', ifFails: 'The code on the poster did nothing. 31 people wrote angry letters.', share: 25 },
      { label: 'The big umbrella, code twice', input: { price: 30, codes: 2 }, want: 'You pay $26', ifFails: 'The big umbrella went out far too cheap, all month.', share: 4 },
      { label: 'A key ring for three dollars, with the code', input: { price: 3, codes: 1 }, want: 'You pay $0', ifFails: 'Every key ring came with a free dollar. They were gone in an hour.', share: 3 },
    ],
    guess: 'Omar thinks somebody broke into his computer.',
    story: 'The poster in the window says: code RAIN, four dollars off.',
    clue: 'The man typed the code RAIN three times. Every time, four dollars came off.',
    questions: [
      { label: 'Is there a discount right now?', say: 'Yes! Code RAIN, four dollars off. The poster is in the window. It is a very nice poster.', words: ['discount', 'code', 'sale', 'offer', 'poster'] },
      { label: 'What did the man do?', say: 'He typed for a long time. He smiled the whole time. Nobody smiles at my checkout.', words: ['man', 'did', 'do', 'type'] },
      { label: 'When did it start?', say: 'On Monday. Before that the app was very boring. I miss that.', words: ['when', 'start', 'since', 'new'] },
      { label: 'What have you tried?', say: 'I changed my password. Three times. Now I do not know it.', words: ['tried', 'try', 'already'] },
    ],
    scout: [
      { label: 'Read his order line by line', report: 'He typed RAIN three times. Each time the app took four dollars off. Ten minus twelve is minus two.', rows: [['RAIN', '- $4'], ['RAIN', '- $4'], ['RAIN', '- $4']] },
      { label: 'Look at the shop window', report: 'There is a poster: code RAIN, four dollars off. It does not say how often.' },
      { label: 'Look for a break-in', report: 'Nobody broke in. The only visitor to the computer tonight was a cat.' },
    ],
    chain: ['A man puts an umbrella for $10 in the basket', 'He types the code RAIN, and $4 come off', 'He types it again, and $4 come off again', 'After the third time the price is minus $2', 'The app pays him $2'],
    breaksAt: 2,
    gap: { answer: 'Math.min(codes, 1)', hint: 'codes says how often somebody typed the code. How often should it count?' },
    tell: { cause: 'The app took four dollars off every time somebody typed the code. The man typed it three times.', fix: 'The code now counts once for each order, however often you type it.', jargon: 'The coupon handler was not idempotent and lacked a clamp on the subtotal.', blame: 'You were hacked because your password was weak.' },
    decision: {
      situation: 'Nine people typed the code more than once and paid too little.',
      choices: [
        { label: 'Let them keep it and fix the app tonight', later: 'Two of the nine came back and bought a second umbrella. They told everybody how nice Omar is.' },
        { label: 'Write to them and ask for the money', later: 'Three people paid. Six wrote a review. Omar does not read reviews any more.' },
        { label: 'Say nothing, and stop all codes from now on', later: 'Nobody noticed the nine orders. But 31 people noticed that the poster was not true.' },
      ],
    },
    senior: 'Nobody broke in. The app did exactly what it was told: a code takes four dollars off. Nobody had said how often. When something can be done once, somebody will do it three times. Ask that question before you ship, not after.',
    allGood: 'The code worked once for everybody, all month. Omar sold 210 umbrellas and changed his password back.',
  },
};
