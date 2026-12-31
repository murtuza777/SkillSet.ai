import type { ReactNode } from 'react';

import { goesOn } from './goes-on';

/**
 * The one place for your hands. The world stays free on the left (on a phone: above), one thing at a time stands
 * in here, and under it what comes next. When a screen is too low for the thing, it scrolls and the next step stays. Whatever is not needed right now is not on the screen.
 */
export const Dock = ({ label, wide, foot, children }: { label: string; wide?: boolean; foot?: ReactNode; children: ReactNode }) => (
  <section className={`dock ${wide ? 'wide' : ''}`} data-over aria-label={label}>
    <div className="inside" ref={goesOn}>{children}</div>
    {foot && <div className="foot">{foot}</div>}
  </section>
);
