import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/gabarito';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/kalam/700.css';
import '@fontsource/dela-gothic-one/400.css';

import { TRY_AGAIN } from './try-again';
import './css/base.css';
import './css/kit.css';
import './css/open.css';
import './css/town.css';
import './css/calls.css';
import './css/scenes.css';
import './css/press.css';
import './css/ad.css';
import './css/later.css';
import './css/first.css';
import './css/dock.css';
import './css/low.css';

const text = 'Run a studio with AI agents and solve realistic client problems. Brief the AI, check its work, make the call, and see what happens next. Free, in your browser, no code needed.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'https://skillset-ai-web.mdmurtuzaali777.workers.dev'),
  title: { default: 'SkillSet: practice AI-native skills in a real-world simulation', template: '%s | SkillSet' },
  description: text,
  openGraph: { siteName: 'SkillSet', title: 'Practice AI-native skills in a real-world simulation', description: text, images: [{ url: '/og.png', width: 1200, height: 630, alt: 'A yellow van in front of a small software studio, in a town at night' }], type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#14323d', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head><script dangerouslySetInnerHTML={{ __html: TRY_AGAIN }} /></head><body>{children}</body></html>;
}
