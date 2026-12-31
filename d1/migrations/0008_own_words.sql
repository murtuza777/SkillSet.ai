-- Three people talked about themselves as "he" and "she".
UPDATE cases SET skin = replace(skin, 'The till was changed last week, and nobody told her.', 'The till was changed last week, and nobody told us.') WHERE id = 'c-087a5b46-7f42';
UPDATE cases SET skin = replace(skin, 'He has the numbers to prove it, mostly.', 'I have the numbers to prove it, mostly.') WHERE id = 'c-9707af9a-3fe5';
UPDATE cases SET skin = replace(skin, 'She keeps telling me, write it down properly this time and the numbers will stay where you put them.', 'I keep saying, write it down properly this time and the numbers will stay where you put them.') WHERE id = 'c-c5f2ee88-57bf';
