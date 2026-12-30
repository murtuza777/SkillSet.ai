import type { Order } from './case-rules';
import type { FieldId, Look, Size } from './types';

/**
 * The seeds of every made-up problem. An AI that may write anything writes the same five stories, so we draw
 * a kind of mistake, a kind of company and a person at random, and the AI makes a new story out of them.
 * Every line is something that really goes wrong at work.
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

type Dice = () => number;
const pick = <T>(list: readonly T[], dice: Dice) => list[Math.floor(dice() * list.length)];
/** 4 827 people would look made up. 4 800 looks like somebody counted. */
const round = (n: number) => { const size = 10 ** Math.max(1, Math.floor(Math.log10(n)) - 1); return Math.round(n / size) * size; };

/** Draws the seed of one problem. `had` are kinds of mistakes somebody has seen lately. */
export const draw = (field: FieldId, size: Size, had: string[] = [], dice: Dice = Math.random): Order => {
  const all = TRAPS[field][size];
  const fresh = all.filter((trap) => !had.includes(trap));
  const looks = Object.keys(NAMES) as Look[];
  const look = pick(looks, dice);
  const second = pick(looks.filter((one) => one !== look), dice);
  const [low, high] = PEOPLE[size];
  return {
    field, size, trap: pick(fresh.length ? fresh : all, dice), place: pick(PLACES[size], dice), letter: pick([...'ABCDEFGHJKLMNOPRSTVWZ'], dice),
    client: { name: pick(NAMES[look], dice), look },
    ...(size === 'shop' ? {} : { other: size === 'mid' ? { name: pick(NAMES[second], dice), job: pick(JOBS[field], dice), look: second, ai: false } : { name: pick(ROBOTS, dice), job: 'is the AI of the company', look: second, ai: true } }),
    people: round(low * (high / low) ** dice()),
  };
};

/** Everybody can count the kinds of mistakes, the tests do. */
export const allTraps = () => Object.values(TRAPS).flatMap((sizes) => Object.values(sizes).flat());
