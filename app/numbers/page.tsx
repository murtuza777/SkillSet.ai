import type { Metadata } from 'next';

import { Numbers } from '@/ui/numbers';

/** For the owner. No link leads here, and search engines should leave it alone. */
export const metadata: Metadata = { title: 'Your numbers', robots: { index: false, follow: false } };

export default function Page() {
  return <Numbers />;
}
