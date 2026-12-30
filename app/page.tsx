import { Game } from '@/ui/game';
import { Wipe } from '@/ui/kit/wipe';
import { WorldView } from '@/ui/world-view';

/** The page that arrives first shows the title. Who has played before goes to town, so the title must not flash by. */
const KNOWN = "try{if(JSON.parse(localStorage.getItem('skillset-1')||'{}').level)document.head.append(Object.assign(document.createElement('style'),{textContent:'main.title{visibility:hidden}'}))}catch{}";

export default function Home() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: KNOWN }} />
      <WorldView />
      <Game />
      <Wipe />
    </>
  );
}
