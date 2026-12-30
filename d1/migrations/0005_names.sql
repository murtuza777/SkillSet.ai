-- Some invented companies had the name of a real one. The problems are good, so only the names change.
UPDATE cases SET skin = replace(skin, 'Harbor Bank', 'Saltmoor Bank') WHERE id = 'c-3e8fc4da-4afc';
UPDATE cases SET skin = replace(skin, 'FlexFit', 'Bendwell') WHERE id = 'c-c97f2205-77dd';
UPDATE cases SET skin = replace(skin, 'FlexFit', 'Bendwell') WHERE id = 'c-775b23b8-face';
UPDATE cases SET skin = replace(skin, 'Sonora', 'Sonorelle') WHERE id = 'c-afa1f33e-b366';
UPDATE cases SET skin = replace(skin, 'Lumen', 'Glimmerfold') WHERE id = 'c-3880e9fe-d122';
UPDATE cases SET skin = replace(skin, 'SwiftLine', 'Dashmoor') WHERE id = 'c-b951e3a4-8836';
UPDATE cases SET skin = replace(skin, 'CineLux', 'Cinemoor') WHERE id = 'c-02c07f89-dce1';
UPDATE cases SET skin = replace(skin, 'Lumen Dance', 'Tumblewick Dance') WHERE id = 'c-f5107802-9a5e';
UPDATE cases SET skin = replace(skin, 'SwiftBox', 'Boxwren') WHERE id = 'c-fabd3a19-b11f';
UPDATE cases SET skin = replace(skin, 'Olympus Fitness', 'Hillbeam Fitness') WHERE id = 'c-6abf75bf-335c';
UPDATE cases SET skin = replace(skin, 'Kew Gardens', 'Fernmoor Gardens') WHERE id = 'c-99e3ddca-1347';
UPDATE cases SET skin = replace(skin, 'StayNest', 'Restwren') WHERE id = 'c-22f06034-68aa';
