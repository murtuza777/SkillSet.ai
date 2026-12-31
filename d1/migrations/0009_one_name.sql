-- The sign outside said one name, and whoever called said another.
UPDATE cases SET skin = replace(skin, 'Fjordane Bank', 'Fenwick Trust') WHERE id = 'c-03bb6ea9-031c';
UPDATE cases SET skin = replace(skin, 'Linden Nook', 'Larkspur Lodge') WHERE id = 'c-af62bcfa-367b';
