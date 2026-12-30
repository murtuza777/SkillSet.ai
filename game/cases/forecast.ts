import type { Skin } from '../types';

/**
 * Business, at a company the whole world knows. Its own AI is sure and wrong: it adds up dollars, euros and yen
 * as if they were the same. The quick fix repairs the one shop everybody is looking at.
 */
export const FORECAST: Skin = {
  id: 'forecast', family: 'case', title: 'The shop with one chair', hook: 'The report says it is the best shop in the world', place: 'Moon Noodles',
  client: { name: 'Mina', job: 'decides where Moon Noodles opens new shops', look: 'mina' },
  hello: 'Good evening. Mina, from Moon Noodles. We cook in eleven countries.',
  worry: 'Our report says the shop in Tokyo sells ninety times more than the one in New York. I was in Tokyo last week. It is a very nice shop. It has one chair.',
  thing: { one: 'report', many: 'reports' }, who: { one: 'guest', many: 'guests' }, item: 'noodle', price: 8, spots: ['', ''], spot: '', button: 'Make the plan',
  case: {
    field: 'business', size: 'big', trap: 'numbers that do not mean the same', it: 'report', people: 400000,
    ask: 'Tomorrow we sign for ten more shops there. Somebody typed two zeros too many, right?',
    inputs: [{ key: 'sales', label: 'Sold this month' }, { key: 'grow', label: 'We grow, percent' }],
    steps: [
      { name: 'collect', about: 'Asks every shop for its number', code: '// Step 1. Shops that sold nothing are closed.\nexports.run = ({ sales, grow }) => {\n  return { open: sales.filter(({ sold }) => sold > 0), grow };\n};' },
      { name: 'add-up', about: 'Gives every city its number', code: '// Step 2. One number for every city.\nexports.run = ({ open, grow }) => {\n  const city = {};\n  for (const shop of open) city[shop.city] = shop.sold;\n  return { sold: city, grow };\n};' },
      { name: 'best', about: 'Looks for the biggest number', code: '// Step 3. The city that sells the most.\nexports.run = ({ sold, grow }) => {\n  const cities = Object.keys(sold);\n  const best = cities.reduce((a, b) => (sold[b] > sold[a] ? b : a));\n  return { best, now: sold[best], grow };\n};' },
      { name: 'plan', about: 'Says where the new shops go', code: '// Step 4. What the best city sells next month.\nexports.run = ({ best, now, grow }) => {\n  const next = Math.round(now * (1 + grow / 100));\n  return `Open in ${best}. Next month: $${next}`;\n};' },
    ],
    broken: 'add-up',
    right: {
      label: 'Turn every number into dollars before you compare', say: 'Done. Dollars, euros, yen: now they all speak dollar.', plain: 'Every shop sends its own money. The report turns it into dollars first and compares after that.', file: 'add-up',
      code: '// Step 2. One number for every city, in dollars.\nconst worth = { dollar: 1, euro: 1.1, yen: 0.01 };\nexports.run = ({ open, grow }) => {\n  const city = {};\n  for (const shop of open) city[shop.city] = Math.round(shop.sold * worth[shop.money]);\n  return { sold: city, grow };\n};',
    },
    quick: {
      label: 'Take two zeros off the number from Tokyo', say: 'Fixed! Tokyo is small again. One chair, one small number.', plain: 'The number from Tokyo is divided by 100. All other cities stay as they are.', file: 'add-up',
      code: "// Step 2. One number for every city.\nexports.run = ({ open, grow }) => {\n  const city = {};\n  for (const shop of open) city[shop.city] = shop.city === 'Tokyo' ? shop.sold / 100 : shop.sold;\n  return { sold: city, grow };\n};",
    },
    over: {
      label: 'Count only the shops that sell in dollars', say: 'Done. Only dollars now. No more trouble with the others.', plain: 'Shops with other money are not in the report any more.', file: 'collect',
      code: "// Step 1. Only shops that sell in dollars.\nexports.run = ({ sales, grow }) => {\n  return { open: sales.filter(({ sold, money }) => sold > 0 && money === 'dollar'), grow };\n};",
    },
    tries: [
      { label: 'New York, Boston and Tokyo', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Boston', sold: 400, money: 'dollar' }, { city: 'Tokyo', sold: 80000, money: 'yen' }], grow: 10 }, want: 'Open in New York. Next month: $990', ifFails: 'Ten new shops opened in Tokyo. There were not enough guests for the first one.', share: 30 },
      { label: 'Only shops in America', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Boston', sold: 950, money: 'dollar' }], grow: 10 }, want: 'Open in Boston. Next month: $1045', ifFails: 'The plan for America was wrong, and nobody knew why.', share: 25 },
      { label: 'New York and Paris sell nearly the same', input: { sales: [{ city: 'New York', sold: 1050, money: 'dollar' }, { city: 'Paris', sold: 1000, money: 'euro' }], grow: 0 }, want: 'Open in Paris. Next month: $1100', ifFails: 'Paris lost its new shops to New York. The euros had been counted as dollars.', share: 14 },
      { label: 'A new shop opens in Osaka', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Paris', sold: 1000, money: 'euro' }, { city: 'Osaka', sold: 70000, money: 'yen' }], grow: 10 }, want: 'Open in Paris. Next month: $1210', ifFails: 'The report fell in love with Osaka. Same money as Tokyo, same mistake, ten more empty shops.', share: 12 },
      { label: 'Tokyo really is the best', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Tokyo', sold: 300000, money: 'yen' }], grow: 0 }, want: 'Open in Tokyo. Next month: $3000', ifFails: 'Tokyo had a wonderful month, and the report did not believe it.', share: 5 },
      { label: 'Six shops, three kinds of money', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Boston', sold: 400, money: 'dollar' }, { city: 'Paris', sold: 1000, money: 'euro' }, { city: 'Rome', sold: 1200, money: 'euro' }, { city: 'Tokyo', sold: 90000, money: 'yen' }, { city: 'Osaka', sold: 70000, money: 'yen' }], grow: 10 }, want: 'Open in Rome. Next month: $1452', ifFails: 'With all shops in it, the report chose the wrong country every time.', share: 11 },
      { label: 'Paris is closed for a month', input: { sales: [{ city: 'New York', sold: 900, money: 'dollar' }, { city: 'Paris', sold: 0, money: 'euro' }, { city: 'Tokyo', sold: 60000, money: 'yen' }], grow: 0 }, want: 'Open in New York. Next month: $900', ifFails: 'One closed shop, and the whole plan fell over.', share: 3 },
    ],
    guess: 'Mina thinks somebody typed two zeros too many.',
    story: 'The shop in Tokyo has one room and one chair. It sold twelve bowls today.',
    clue: 'Every shop sends its own money: dollars, euros, yen. 100 yen are about one dollar. The report compares them as if they were the same.',
    questions: [
      { label: 'What is the shop in Tokyo like?', say: 'Lovely. One cook, one room, one chair. I waited forty minutes for the chair.', words: ['tokyo', 'shop', 'like', 'there', 'chair'] },
      { label: 'Who sends you the numbers?', say: 'Every shop sends one number a month. New York, Paris, Tokyo, all of them. It is a very short mail.', words: ['who', 'number', 'numbers', 'send', 'where', 'from'] },
      { label: 'Who reads this report?', say: 'Every shop we have. It says what they cook, how much they buy, and where we open. So please be quick.', words: ['reads', 'uses', 'who', 'report'] },
      { label: 'When did it start?', say: 'When we went to Japan. Before that we were only in America, and the report was always right.', words: ['when', 'start', 'since', 'new', 'changed'] },
    ],
    scout: [
      { label: 'Read the mails from the shops', report: 'Every shop writes one number, in its own money. 80000 yen are about 800 dollars. The report never looks at the word after the number.', rows: [['New York', '900', 'dollars'], ['Paris', '1000', 'euros'], ['Tokyo', '80000', 'yen']] },
      { label: 'Visit the shop in Tokyo', report: 'One room, one chair, one very good cook. They sold twelve bowls today. One of them was mine.' },
      { label: 'Look for a typing mistake', report: 'Nobody typed a zero too many. The number is right. I counted the zeros twice, and then once more for fun.' },
    ],
    chain: ['The shop in Tokyo sells noodles for 80000 yen', 'It sends the number 80000 to the report', 'The report reads 80000 as if it were dollars', '80000 is much more than the 900 from New York', 'The plan says: open the new shops in Tokyo'],
    breaksAt: 2,
    gap: { answer: 'worth[shop.money]', hint: 'The list on top says what each kind of money is worth. How do you find the right one for this shop?' },
    tell: { cause: 'Every shop sends its own money. The report read 80000 yen as if it were 80000 dollars. It is about 800.', fix: 'The report turns every number into dollars first. Then it compares.', jargon: 'The aggregation had no currency normalisation across the FX units.', blame: 'Somebody in Tokyo typed two zeros too many.' },
    decision: {
      situation: 'The old report has already sent forty cooks to Tokyo. There is one chair.',
      choices: [
        { label: 'Bring all forty cooks back home', later: '31 cooks came home. Nine had learned Japanese by then, and quit. Their own noodle shop is next door.' },
        { label: 'Let every cook choose: stay or go', later: 'Half of them stayed. It cost far more than planned, and nobody was angry.' },
        { label: 'Keep them there, and do not say why', later: 'It was quiet for three weeks. Then a cook asked about it in front of the whole company.' },
      ],
    },
    other: { name: 'Atlas', job: 'is the AI of Moon Noodles', look: 'theo', ai: true, says: 'Tokyo is our best shop. I am 99 percent sure. I am always 99 percent sure.' },
    senior: 'Atlas did not lie. It compared numbers and never asked what they were. A number without its unit is only half a number: yen, euros, grams, hours. When one number is a hundred times bigger than the others, do not ask who typed it wrong. Ask what it counts.',
    allGood: 'The new shops opened where the guests are, and people stood in line on the first day. The shop in Tokyo got a second chair.',
  },
};
