-- Without somebody who spends more than they have, a repair that lets the balance fall under zero looked right.
UPDATE cases SET skin = json_insert(skin, '$.case.tries[#]', json('{"label": "Start 2, earn 3, spend 9", "input": {"points": 2, "earned": 3, "spent": 9}, "want": "You now have 0 points", "ifFails": "Some people spent points they did not have, and the app wrote a number below zero. 6 of them took a photo of it.", "share": 5}')) WHERE id = 'c-8838540d-7786' AND json_array_length(skin, '$.case.tries') = 7;
-- The hint had the answer in it.
UPDATE cases SET skin = json_set(skin, '$.case.gap.hint', 'Nobody can spend more than they have. How many points may really be taken off?') WHERE id = 'c-8838540d-7786';
-- The tailor's birthdays go wrong where the app throws the month and the day away, not one step later.
UPDATE cases SET skin = json_set(skin, '$.case.breaksAt', 1) WHERE id = 'c-1f77793c-1c2b';
-- Ann was promised a coin, and yet the tea house took more. Now she is the one who pays it, and the numbers and the people agree.
-- The client says only sentences that are already recorded.
UPDATE cases SET skin = json_set(skin,
  '$.hook', 'Ann pays one coin more on every visit. The evening count forgot',
  '$.case.story', 'Ann promised to pay one extra coin on every visit, for the new stove. It is written on a card behind the till.',
  '$.case.clue', 'The count takes 3 coins for each visit of Ann. She pays 4. With four visits the report says 18 coins, but the till has 22.',
  '$.case.questions[0].say', 'Yes, Ann. She comes a lot. It is on a card behind the till.',
  '$.case.scout[1].report', 'There is a card: Ann pays one extra coin on every visit, for the new stove. It is signed by Ann.',
  '$.case.chain[2]', 'The count takes 3 coins for each of her visits, so 12 coins',
  '$.case.tell.cause', 'The count takes 3 coins per visit from everybody. Ann pays one coin more on every visit, and the count did not know that.',
  '$.case.tell.fix', 'The count now adds the extra coin Ann pays on each visit. Everybody else stays at 3.',
  '$.case.decision.situation', 'Ann came in four times tonight. She is our best customer. She saw the paper and left without her tea.',
  '$.case.decision.choices[0]', json('{"label": "Call Ann tonight, say sorry and show her the right count", "later": "Ann came back the next day and brought a friend. The call took ten minutes and Bruno went home late."}'),
  '$.case.decision.choices[1]', json('{"label": "Write Ann a note and fix the count tomorrow", "later": "Ann read the note and smiled. The report was wrong for one more evening, and Bruno counted the till by hand."}'),
  '$.case.decision.choices[2]', json('{"label": "Say nothing and give Ann a free pot of tea next week", "later": "Ann drank the tea with Bo. She still asks now and then if somebody counts her coins."}'),
  '$.case.right.label', 'Count the extra coin Ann pays on every visit',
  '$.case.right.plain', 'Ann pays one coin more than the others on each visit. The report adds it up.',
  '$.case.over.label', 'Count an extra coin for every customer',
  '$.case.quick.plain', 'If Ann visits four times, the report counts 16 coins. Other visits stay at 3 coins each.',
  '$.case.allGood', 'A month later the report matched the till every evening. Ann still paid her extra coin, and the new stove arrived. Bruno stopped counting the till twice.'
) WHERE id = 'c-31f39b94-7b8d';
