import { readFileSync, writeFileSync } from 'node:fs';

import type { Made } from './make-problems';

/** Turns the finished problems into SQL for wrangler, and writes down what they cost. */
const [from, to] = process.argv.slice(2);
const { spent, made } = JSON.parse(readFileSync(from, 'utf8')) as { spent: number; made: Made[] };
const text = (value: string) => `'${value.replaceAll("'", "''")}'`;
writeFileSync(to, [
  `INSERT INTO spend (day, micros, calls) VALUES ('ahead', ${Math.ceil(spent * 1e6)}, 1) ON CONFLICT (day) DO UPDATE SET micros = micros + excluded.micros, calls = calls + 1;`,
  ...made.map(({ skin, order }) => `INSERT OR IGNORE INTO cases (id, field, size, trap, made, proven, skin) VALUES (${[skin.id, order.field, order.size, order.trap, 'ahead'].map(text).join(', ')}, 1, ${text(JSON.stringify(skin))});`),
].join('\n'));
console.log(`${made.length} problems, ${spent.toFixed(4)} dollars`);
