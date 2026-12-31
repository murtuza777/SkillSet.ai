-- Two problems that did not hold together, and two choices that were none: paying only those who ask is hiding it from the others.
DELETE FROM cases WHERE id IN ('c-5a6d7dcf-fdfd', 'c-9f451201-d0dd');
UPDATE cases SET skin = replace(skin, 'Refund only the clubs that complain', 'Refund all five clubs first, and fix the code next week') WHERE id = 'c-3cea7909-b2c9';
UPDATE cases SET skin = replace(skin, 'Saved money, but the other clubs found out and felt cheated, damaging trust.', 'All five clubs had their money the same evening. Until the repair, two more bills were wrong and had to be paid back too.') WHERE id = 'c-3cea7909-b2c9';
UPDATE cases SET skin = replace(skin, 'Hold the money for a week and pay whoever asks', 'Write to every buyer in Norway first, and pay back next month') WHERE id = 'c-44483f3b-f22e';
UPDATE cases SET skin = replace(skin, 'The staff had time to check each case. 300 people got their money back, and 400 who never asked kept waiting.', 'Everybody knew what had happened and the staff could check each case. Some people had needed the money sooner.') WHERE id = 'c-44483f3b-f22e';
