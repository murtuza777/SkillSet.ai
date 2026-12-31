import type { CSSProperties } from 'react';

import { MOODS, MORE, STORIES, type PageSpec, type StoryId } from '@/game/page';

/** What the reporters wrote. It runs on as long as the page has room for it. */
const REPORT: Record<StoryId, string> = {
  ferry: 'The wind turned at four in the morning and stayed. "I have sailed worse," says captain Ada Holm, "but not with ninety bicycles on board." The 7:10 left on time with a full deck and a very quiet choir from Mill Road. Whoever missed it can wait in the pier house, where the coffee is free until noon. The harbour office looks at the waves again at eleven. After that all boats should run as usual, and the bakery on the island gets its flour.',
  market: 'Last year the soup was gone by seven. This year there are four pots, and one of them is only for people who say please. The band from the bus depot plays at eight. Forty stalls stand between the fountain and the fish hall, with lamps on every one of them. Bring a bag, bring your own cup, and bring somebody who can carry. The last bus home leaves at midnight, and the driver says he will wait for the slow dancers.',
  school: 'The buckets in room five had names. The biggest one was called Niagara. Now the children vote on what to do with them, and a small zoo of frogs is in the lead. The new roof is made of wood and grass, and rain will run into the school garden. Lessons go on in the sports hall until the leaves fall. "I will miss the sound a little," says Mr Okoye, who has taught there for thirty years and owns eleven umbrellas.',
};
const SHORT = ['The first book is already late.', 'They have asked for more fish.', 'It has a roof. This time.', 'She says it is the salt.', 'Towels are not included.'];
const CAPTION: Record<StoryId, string> = { ferry: 'The 7:10 waits for nobody.', market: 'Get there before the soup is gone.', school: 'Room five, with a view of the sky.' };

/** Long headlines are set smaller, like a printer would do it. */
const fit = (words: string) => (words.length < 26 ? 1.22 : words.length < 36 ? 1 : words.length < 48 ? 0.86 : 0.74);

/** A real front page, set from the direction the player gave. */
export const Paper = ({ page }: { page: PageSpec }) => {
  const mood = MOODS[page.mood];
  const boats = (
    <div className="boats"><b>Ferry today</b><span><i>7:10</i> leaves</span><span className="gone"><i>8:40</i> stopped</span><span><i>9:30</i> leaves</span></div>
  );
  const picture = page.picture !== 'none' && (
    <figure>
      <img src={`/art/n-${page.lead}.webp`} alt="" />
      <figcaption>{CAPTION[page.lead]}</figcaption>
    </figure>
  );
  return (
    <div className={`front ${page.mood} pic-${page.picture} text-${page.text} many-${page.stories}`} role="img" style={{ '--sheet': mood.paper, '--print': mood.ink, '--spot': mood.accent, '--fit': fit(page.headline) } as CSSProperties}
      aria-label={`A front page. ${page.headline}. Picture: ${page.picture}. ${page.stories} ${page.stories === 1 ? 'story' : 'stories'}. Letters: ${page.text}. Colours: ${mood.name}. Ferry times: ${{ top: 'at the top', below: 'at the bottom', menu: 'in the menu' }[page.times]}.`}>
      <div className="mast"><b>The Harbour Post</b><small><span>Friday</span><span>No. 4108</span><span>Two dollars</span></small></div>
      {page.times === 'top' && boats}
      <div className="lead">
        {picture}
        <h4>{page.headline}</h4>
        <div className="words"><p>{STORIES[page.lead].text} {REPORT[page.lead]}</p></div>
      </div>
      {page.stories > 1 && <ul>{MORE.slice(0, page.stories - 1).map((line, n) => <li key={line}><b>{line}</b><span>{SHORT[n]}</span></li>)}</ul>}
      {page.times === 'below' && boats}
      {page.times === 'menu' && <div className="inside"><span>Menu</span><span>Ferry times: page 12</span></div>}
    </div>
  );
};
