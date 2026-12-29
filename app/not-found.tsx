import Link from 'next/link';

export default function NotFound() {
  return <main className="text-page"><h1>Nobody lives here</h1><p>This page does not exist.</p><Link className="btn sun" href="/">Back to the studio</Link></main>;
}
