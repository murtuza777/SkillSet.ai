import { MOODS, MORE, STORIES, TEXT_PX, type PageSpec } from '@/game/page';

import { art } from '../bits';

/** A real front page, drawn from the direction the player gave. */
export const Paper = ({ page }: { page: PageSpec }) => {
  const mood = MOODS[page.mood];
  const size = TEXT_PX[page.text];
  const times = <p className="times" style={{ borderColor: mood.accent }}><b>Ferry today</b><span>7:10 leaves</span><span>8:40 stopped</span><span>9:30 leaves</span></p>;
  return (
    <div className={`paper ${page.mood}`} style={{ background: mood.paper, color: mood.ink, fontSize: size }} role="img" aria-label={`A front page. ${page.headline}. Picture: ${page.picture}. ${page.stories} stories. Letters: ${page.text}. Colours: ${mood.name}.`}>
      <div className="mast" style={page.mood === 'loud' ? { background: mood.accent, color: mood.onAccent } : { borderColor: mood.accent }}><i>=</i>The Harbour Post</div>
      {page.times === 'top' && times}
      {page.picture !== 'none' && <img className={page.picture} src={art(`n-${page.lead}`)} alt="" />}
      <h4 style={page.mood === 'loud' ? { color: mood.accent } : undefined}>{page.headline}</h4>
      <p>{STORIES[page.lead].text}</p>
      {page.stories > 1 && <ul>{MORE.slice(0, page.stories - 1).map((line) => <li key={line} style={{ borderColor: mood.accent }}>{line}</li>)}</ul>}
      {page.times === 'below' && times}
    </div>
  );
};
