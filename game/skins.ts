import type { Skin } from './types';

/** The missions we wrote by hand. AI-made ones have exactly the same shape. */
export const SKINS: Skin[] = [
  {
    id: 'rosa', family: 'twice',
    title: 'Two charges, one burger', hook: 'Customers pay twice and nobody knows why',
    place: "Rosa's Diner", client: { name: 'Rosa', job: 'runs the diner', look: 'rosa' },
    hello: "Hi, it's Rosa, from the diner. Sorry to call so late.",
    worry: 'Some people paid twice for one burger. A man showed me his bank app today, in front of everyone. I wanted to disappear.',
    thing: { one: 'order', many: 'orders' }, who: { one: 'customer', many: 'customers' },
    item: 'burger', price: 12.5, spots: ['Table 4', 'Table 7'], spot: 'the garden tables', button: 'Order',
  },
  {
    id: 'theo', family: 'last-one',
    title: 'The table for two, times two', hook: 'Two couples, one table, one very bad evening',
    place: 'Low Tide', client: { name: 'Theo', job: 'runs a small fish restaurant', look: 'theo' },
    hello: 'Hello, Theo here, from Low Tide. Do you have a minute?',
    worry: 'Last night two couples came for the same table. One of them had a ring in his pocket. He was going to propose!',
    thing: { one: 'booking', many: 'bookings' }, who: { one: 'guest', many: 'guests' },
    item: 'table', price: 20, spots: ['Table 9', 'Table 3'], spot: 'the terrace', button: 'Book',
  },
  {
    id: 'mina', family: 'wrong-day',
    title: 'The right dog on the wrong day', hook: 'Reminders send people to a locked door',
    place: 'Paws & Claws Clinic', client: { name: 'Mina', job: 'is a vet and runs the clinic', look: 'mina' },
    hello: 'Good evening, this is Mina, from the animal clinic.',
    worry: 'A lady stood outside my door on Saturday, in the rain, with a very big dog. Her visit was on Friday.',
    thing: { one: 'visit', many: 'visits' }, who: { one: 'pet owner', many: 'pet owners' },
    item: 'check-up', price: 45, spots: ['Room 1', 'Room 2'], spot: 'the car park', button: 'Book',
  },
  {
    id: 'june', family: 'bad-count',
    title: 'The report that hates Mondays', hook: 'The numbers say close. The queue says no',
    place: 'The Cone', client: { name: 'June', job: 'sells ice cream by the sea', look: 'june' },
    hello: "Hi, it's June, from The Cone. The ice cream place.",
    worry: 'Your report says Monday sells the least, so I should close on Mondays. But I saw a queue around the corner on a Monday! Tomorrow I have to tell my helper if he still has a job.',
    thing: { one: 'cone', many: 'cones' }, who: { one: 'customer', many: 'customers' },
    item: 'cone', price: 3, spots: ['Window 1', 'Window 2'], spot: 'the beach', button: 'Buy',
  },
];
