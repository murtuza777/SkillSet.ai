import type { Order } from './case-rules';
import type { FieldId, Look, Size } from './types';

/**
 * The seeds of every made-up problem. An AI that may write anything writes the same five stories, so we draw
 * what it is about, a kind of company and a person at random, and the AI makes a new problem out of them.
 * These are mistakes that really happen at work, told as a whole.
 */
const TRAPS: Record<FieldId, Record<Size, string[]>> = {
  code: {
    shop: [
      'stock that is counted before the order is paid, so the last piece looks sold',
      'a gift card that forgets what is left on it',
      'free delivery is decided before the discount and not after it',
      'opening hours after midnight belong to the wrong day',
      'a price for two that is also used for three',
      'a booking ends exactly when the next one starts and is called a clash',
      'a loyalty stamp is also given for things that were sent back',
      'the search does not find names with capitals or spaces',
      'the waiting list calls the newest person first',
      'the deposit is given back even when somebody cancels too late',
      'the age check uses only the year and forgets the birthday',
      'a tip is counted on top of the tax and not on the food',
      'the table for eight is given to two people while bigger groups wait',
      'a code that should only work on weekdays works every day',
    ],
    mid: [
      'the payroll list skips people whose names have accents or two parts',
      'a reminder is sent again to everybody who has paid already',
      'the login code is refused because it is compared as a number and loses its zero in front',
      'somebody who changed the team keeps the rights of the old one',
      'orders above a limit need two signatures, but split orders slip through',
      'a refund is taken from the full price although the customer paid less',
      'the queue puts urgent tickets behind old ones that are not urgent',
      'a subscription that was paused is still charged',
      'the import takes the first line of names as a person, or drops the last line',
      'rounding every line and then the sum gives another total than the bill',
      'a holiday counts as a working day in the delivery promise',
      'the backup plan switches on after one small error and never switches back',
      'a customer with two addresses gets the parcel at the older one',
      'a user who was deleted comes back with the next nightly copy',
    ],
    big: [
      'after a price update one country still shows the old currency sign with the new number',
      'when a server is slow, every phone asks again at the same moment and makes it slower',
      'a new version is switched on by the first letter of the name and not by chance, so one country gets it all',
      'a report is sent to the customer with the next number because the list was sorted in between',
      'old phones do not send a new field, and the app reads that as "no"',
      'the limit for one customer is used for all customers together',
      'the emergency switch turns off the check and leaves the payment on',
      'two systems use miles and kilometres and nobody converts',
      'the copy in another country is a few minutes old and shows sold seats as free',
      'a user limit is checked at login only, so people who stay logged in get around it',
      'people with the same birthday and name are merged into one person',
      'the alarm looks at the average of all countries, so one dark country is not seen',
      'the leap day makes a yearly plan end one day early',
      'an answer from the cache is shown to somebody who has no right to see it',
    ],
  },
  marketing: {
    shop: [
      'a flyer goes to the streets where the shop does not deliver',
      'the ad promises "from 5 dollars" but takes the price of something that is sold out',
      'two for one costs more than it brings, because the margin is too small',
      'the opening party is announced for the date in another date order, day and month swapped',
      'the message about birthdays also goes to people who never gave a birthday',
      'the shop answers every review with thank you, also the angry ones',
      'the best post is chosen by likes, and nobody who liked it lives near the shop',
      'the ad says "free" although a cost comes later',
      'the poster promises a prize to more people than there are prizes',
      'a regular guest gets the offer that is meant to win new people',
      'the ad runs in the hours when the shop is closed',
      'the claim "best in town" is used without any source',
      'the loyalty text says "you have 10 points" to people whose points have run out',
      'the photo of the offer shows a side dish that is not in the price',
    ],
    mid: [
      'the winner of a test is called after a handful of visitors',
      'a newsletter reaches people who had left the list, because names are compared letter by letter',
      'the budget goes to the channel with the most clicks, not the most buyers',
      'one buyer is counted by two channels, so both look great',
      'a discount for everyone is given to people who were going to buy anyway',
      'the age group is picked from guesses, and people without an age count as the youngest',
      'the campaign goes out at nine in the morning of the office and at night for the readers',
      'a health claim that is not allowed slips in with another word',
      'returned goods are not taken off, so the loudest ad looks like the best one',
      'the text greets people with an empty name when the name is missing',
      'the "last chance" mail is sent again every week to the same people',
      'unhappy customers with an open complaint get a cheerful sales mail',
      'the reach adds the same people up for every day',
      'a cheap click from robots is taken for interest',
    ],
    big: [
      'a slogan is rude in one of the countries it goes to',
      'the rule about consent of one country is used for all countries',
      'the price in the ad has no tax in countries where it must have it',
      'a star of the campaign is in trouble in one country and the ad still runs there',
      'the average of all countries hides that the ad fails in the biggest one',
      'the last ad before the sale gets all the credit and the others lose their money',
      'the "customers also liked" picture shows things that are not allowed for children',
      'a holiday greeting goes to countries that do not have that holiday',
      'a green promise is made for all products and is only true for one',
      'the segment "new customers" also holds old customers with a new phone',
      'the same person gets the ad on five devices and is counted as five',
      'the discount for one country can be used by everybody who changes the setting',
      'a crisis starts and planned happy posts keep going out by themselves',
      'the translation tool changes a number, because comma and point mean the opposite there',
    ],
  },
  business: {
    shop: [
      'days on which the shop was closed count as days without any sales',
      'the cheapest box is not the cheapest for each piece',
      'one giant order makes a quiet month look good',
      'a helper is planned for the busiest hour of the week and not for the usual one',
      'the price is raised by ten percent and then lowered by ten percent, and that is not the same',
      'the order for next week ignores what is still on the shelf',
      'the profit forgets the rent, because it is paid only every three months',
      'food that was thrown away is counted as sold',
      'the most loved dish loses money on every plate',
      'the comparison with last year takes a week with a holiday in it',
      'the loan looks cheap because the fee is not in the sum',
      'the tips are shared by hours, and hours of sick people count too',
      'the plan for the winter takes the numbers of the summer',
      'a customer who pays late is counted as money that is already there',
    ],
    mid: [
      'the average wait looks fine and hides the mornings when everybody waits for an hour',
      'customers who left are hidden behind new ones, so the total still grows',
      'a bonus rewards the number of calls, so people hang up early',
      'the forecast ignores that a holiday falls into the month',
      'the cheapest supplier is chosen without the cost of late deliveries',
      'people who left the company are still in the average pay',
      'the project is called "almost done" because the easy tasks were counted like the hard ones',
      'a survey was answered only by people who had time, the happy ones',
      'the meeting room plan counts bookings and not the people who really came',
      'the report compares a full month with a month that is still running',
      'the team that writes down its mistakes looks worse than the one that hides them',
      'growth of 50 percent is from two customers to three',
      'sick days are planned as if they were spread evenly over the year',
      'the same cost is in two departments and is saved only once',
    ],
    big: [
      'dollars, euros and yen are added as if they were the same',
      'a factory is closed because of its cost, but it makes a part that all others need',
      'the goal of one country is copied to a country ten times smaller',
      'a contract with a rule in small print is summed up without that rule',
      'the plan orders for the best case in every country at once',
      'the savings of a merger are counted by both companies',
      'the ranking of the regions uses the total and not the total per person',
      'a price war is started because of one wrong number from a competitor',
      'the risk list sorts by how often and forgets how bad',
      'the forecast takes the week of a big promotion as a normal week',
      'the delivery date is the average, so half of the customers wait longer',
      'the layoff list counts parents on leave as people without results',
      'profit in one country is only a bill to another part of the same company',
      'the numbers of a new system and an old one overlap for one month',
    ],
  },
};

/**
 * A fixed list ends one day. So most problems start from two things that are drawn on their own: a part of the work,
 * and the way somebody slipped. The AI finds out what can go wrong between them, and that is a new mistake every time.
 */
const WORK: Record<FieldId, Record<Size | 'all', string[]>> = {
  code: {
    all: [
      'gift cards and credit', 'refunds and returns', 'stock and reservations', 'booking times', 'sign up and login codes', 'search results', 'delivery times and fees', 'reminders by message', 'discounts and vouchers', 'who may see or change what',
      'an AI chat assistant that answers customers', 'an AI that sorts incoming messages', 'importing a list from another program', 'a waiting line', 'invoices and part payments', 'uploads and size limits', 'opening hours', 'a rating with stars',
    ],
    shop: ['table or seat plans', 'loyalty points', 'orders for pick-up', 'a repair ticket', 'a price board', 'a class list'],
    mid: ['subscriptions and pauses', 'approvals with two people', 'shifts and staff accounts', 'support tickets and their priority', 'a warehouse scanner', 'the nightly copy of the data', 'warnings and alarms', 'contracts and notice periods'],
    big: ['servers under heavy load', 'a new version for some people first', 'copies of the data in several countries', 'money in several currencies', 'fraud checks on payments', 'keeping people logged in on many devices', 'deleting the data of somebody who asks for it', 'a switch for emergencies', 'time zones', 'limits for programs that ask too often'],
  },
  marketing: {
    all: [
      'who gets a newsletter', 'a price in an ad', 'a test of two versions', 'the budget of a campaign', 'customer reviews', 'photos and what they promise', 'a competition with prizes', 'texts written by an AI and checked against the facts', 'a slogan with a claim', 'the time a post goes out',
      'counting who came because of an ad', 'a welcome offer', 'the words people search for', 'a survey', 'people who asked not to be written to', 'a last chance offer', 'working with somebody who has many followers', 'a call to an event',
    ],
    shop: ['flyers in the neighbourhood', 'a sign at the door', 'a stamp card', 'an opening party', 'birthday greetings', 'a local newspaper ad'],
    mid: ['the segments of a customer list', 'one budget for several channels', 'a series of mails', 'customers who are about to leave', 'an AI that chooses the picture for each reader', 'reports for the head of sales', 'a landing page', 'sponsoring a club'],
    big: ['the same ad in many countries', 'consent and privacy rules', 'offers for children and adults', 'a crisis while planned posts go out', 'a green promise', 'a famous face', 'prices with and without tax', 'reach over many devices', 'the launch of a new product', 'an AI that translates ads'],
  },
  business: {
    all: [
      'the order for next week', 'the price of a product', 'the plan of the shifts', 'what one customer brings in', 'money that is still to come', 'comparing two suppliers', 'the profit of one product', 'a forecast', 'the average of something', 'a summary written by an AI and checked against the numbers',
      'a bonus for good work', 'a loan or a payment plan', 'sales compared with last year', 'waste and losses', 'the cost of a new idea', 'how busy an hour or a day is', 'a list of what to do first', 'customers who stop coming',
    ],
    shop: ['the till at the end of the day', 'the shelf that is always empty', 'opening one more day', 'a second helper', 'the menu', 'a rent that goes up'],
    mid: ['the waiting time of customers', 'a budget of several teams', 'hiring', 'a delay in a project', 'a survey among the staff', 'stock in two warehouses', 'complaints per product', 'the cost of a machine that stands still'],
    big: ['countries with different money', 'closing or keeping a place', 'the risks of the company', 'goals for every country', 'a merger', 'a promise to the owners of shares', 'the supply of one rare part', 'a price war', 'numbers from an old and a new system', 'what an AI advises the board'],
  },
};
/** How people, and AIs, slip. */
const SLIPS = [
  'somebody who is exactly on the limit lands on the wrong side', 'something is counted two times', 'something that belongs in is left out', 'something that is over or cancelled still counts', 'two things happen in the wrong order', 'the first one is taken where it should be the best or the newest', 'the rule is right for one and is used for all',
  'an empty or missing answer is read as a zero or a no', 'zero is treated like nothing at all', 'two units or kinds are mixed up', 'a total is used where it should be for each one', 'an average hides the few who suffer', 'a part is rounded too early', 'the percentage is taken from the wrong amount', 'an old value is used although there is a new one',
  'two of the same name are taken for one', 'one person written in two ways is taken for two', 'the condition says "or" where it should say "and"', 'the check looks at the wrong one of two numbers', 'there is no upper end', 'a day is missing at the start or at the end', 'the exception that somebody was promised is forgotten', 'the list is sorted the wrong way round',
  'what is easy to count is counted, and not what matters', 'only the first few are looked at',
];

const PLACES: Record<Size, string[]> = {
  shop: ['bakery', 'bike repair shop', 'flower shop', 'barber', 'small gym', 'bookshop', 'fish stall', 'pizza van', 'music school', 'toy shop', 'tailor', 'garden centre', 'board game cafe', 'dentist', 'dance studio', 'cheese shop', 'boat rental', 'photo studio', 'guest house', 'plant nursery', 'tea house', 'swimming school', 'shoe maker', 'farm shop', 'laundry', 'escape room', 'dog groomer', 'pottery studio', 'taxi with three cars', 'second-hand clothes shop', 'camping site', 'soup kitchen with a delivery van'],
  mid: ['chain of twelve gyms', 'company that rents tools', 'regional train line', 'online language school', 'food box delivery', 'hospital group', 'publisher of school books', 'furniture maker', 'ticket shop for concerts', 'car sharing service', 'hotel group', 'company that builds solar roofs', 'pet food brand', 'mail order for tea', 'housing office', 'cinema chain', 'ferry company', 'insurance for bikes', 'warehouse for parcels', 'sports club with a stadium', 'job agency', 'call centre', 'energy supplier for a city', 'outdoor clothes brand', 'museum with four houses', 'wholesaler for restaurants'],
  big: ['airline', 'maker of phones', 'world-wide coffee chain', 'video streaming service', 'bank in thirty countries', 'maker of electric cars', 'parcel service', 'online market', 'maker of games', 'hotel platform', 'soft drink maker', 'fashion house', 'maker of medicines', 'social network', 'supermarket group', 'maps and navigation service', 'toy maker', 'music streaming service', 'furniture giant', 'shipping line', 'travel search engine', 'maker of kitchen machines'],
};

/** The faces of the game, and names that go with them. Nobody here lives in town already. */
const NAMES: Record<Look, string[]> = {
  rosa: ['Elena', 'Carla', 'Lucia', 'Paula', 'Bianca'], omar: ['Samir', 'Karim', 'Tarek', 'Nabil', 'Ravi'], june: ['Robin', 'Casey', 'Alma', 'Tilda', 'Pippa'],
  theo: ['Viktor', 'Anton', 'Marek', 'Stefan', 'Bruno'], mina: ['Yuki', 'Hana', 'Mei', 'Suki', 'Lin'], walt: ['Arthur', 'Henry', 'Otto', 'Frank', 'Albert'],
  ines: ['Clara', 'Marta', 'Nora', 'Sofia', 'Vera'], kofi: ['Kwame', 'Ade', 'Jabari', 'Moses', 'Tunde'],
};
const JOBS: Record<FieldId, string[]> = {
  code: ['runs the help desk', 'leads the web team', 'looks after the servers', 'is the head of product'],
  marketing: ['runs the social media', 'is the head of sales', 'designs the campaigns', 'writes the texts'],
  business: ['does the books', 'plans the shifts', 'is the head of buying', 'runs the stores'],
};
/** What big companies call their own AI. */
const ROBOTS = ['Atlas', 'Minerva', 'Captain Count', 'Professor Plus', 'Doctor Data'];
const PEOPLE: Record<Size, [number, number]> = { shop: [30, 400], mid: [3000, 60_000], big: [300_000, 9_000_000] };

/** What people think went wrong when they have no idea. Without this an AI always thinks of burglars. */
const GUESSES = [
  'the new colleague pressed a wrong button', 'the customers read it wrong', 'the printer mixes things up', 'the internet is too slow at night', 'a rival down the road is behind it', 'the last update broke it', 'the phone company is to blame',
  'it is the heat', 'the summer time confuses the computer', 'somebody typed too fast', 'the supplier sent wrong numbers', 'the computer is simply too old', 'it happens only when it rains', 'people make it up to get something for free', 'the tax office changed a rule',
  'the battery is nearly empty', 'too many people use it at once', 'it is their own fault', 'the screen shows it wrong and the rest is fine', 'the person before them left it like that', 'it is a holiday somewhere', 'the numbers come from last year', 'the AI is tired', 'one customer has a strange phone',
];
/** What they have tried already. */
const TRIED = [
  'counted everything by hand, until midnight', 'wrote a sign for the door', 'called the hotline and heard music', 'read the manual up to page four', 'asked the AI, and it said all is well', 'made tea and waited', 'changed the colour of the page', 'asked everybody at lunch', 'printed it, and then printed it again',
  'moved the computer to another table', 'gave the unhappy people a biscuit', 'did it with pen and paper for a day', 'watched it very closely', 'slept on it', 'deleted it and typed it in again', 'said sorry eleven times',
];
/** Where there is something to see that does not help. */
const ASIDES = [
  'the calendar on the wall', 'the printer', 'a photo from the opening day', 'the guest book', 'the phone bill', 'the coffee machine', 'the lost property box', 'the plan of the shifts', 'the weather that night', 'the sticky notes on the screen', 'the drawer with the cables', 'the list of birthdays',
  'the delivery that came that day', 'the suggestion box', 'the plant next to the computer', 'the parking place', 'the key board by the door', 'the radio', 'the notice board', 'the bin with the paper',
];

type Dice = () => number;
const pick = <T>(list: readonly T[], dice: Dice) => list[Math.floor(dice() * list.length)];
/** 4 827 people would look made up. 4 800 looks like somebody counted. */
const round = (n: number) => { const size = 10 ** Math.max(1, Math.floor(Math.log10(n)) - 1); return Math.round(n / size) * size; };

/** Draws the seed of one problem. `had` are kinds of mistakes somebody has seen lately. */
export const draw = (field: FieldId, size: Size, had: string[] = [], dice: Dice = Math.random): Order => {
  const known = TRAPS[field][size].filter((trap) => !had.includes(trap));
  const every = [...WORK[field][size], ...WORK[field].all];
  const work = every.filter((one) => !had.some((trap) => trap.startsWith(`${one}: `)));
  // One in five is a mistake we know from real life. The others the AI has to find.
  const own = known.length > 0 && dice() < 0.2;
  const about = own ? undefined : pick(work.length ? work : every, dice), slip = pick(SLIPS, dice);
  const looks = Object.keys(NAMES) as Look[];
  const look = pick(looks, dice);
  const second = pick(looks.filter((one) => one !== look), dice);
  const [low, high] = PEOPLE[size];
  return {
    field, size, trap: about ? `${about}: ${slip}` : pick(known, dice), ...(about ? { about, slip } : {}), place: pick(PLACES[size], dice), letter: pick([...'ABCDEFGHJKLMNOPRSTVWZ'], dice),
    client: { name: pick(NAMES[look], dice), look },
    ...(size === 'shop' ? {} : { other: size === 'mid' ? { name: pick(NAMES[second], dice), job: pick(JOBS[field], dice), look: second, ai: false } : { name: pick(ROBOTS, dice), job: 'is the AI of the company', look: second, ai: true } }),
    people: round(low * (high / low) ** dice()),
    mood: { guess: pick(GUESSES, dice), tried: pick(TRIED, dice), aside: pick(ASIDES, dice) },
  };
};

/** Everybody can count the kinds of mistakes, the tests do. */
export const allTraps = () => Object.values(TRAPS).flatMap((sizes) => Object.values(sizes).flat());
export const allSeeds = (field: FieldId, size: Size) => [...WORK[field][size], ...WORK[field].all].flatMap((about) => SLIPS.map((slip) => `${about}: ${slip}`));
