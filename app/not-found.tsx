import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="text-page lost">
      <h1 className="shout">Nobody lives here</h1>
      <p className="hook">This page does not exist.</p>
      <Link className="slab sun" href="/"><span className="face"><b>Back to the studio</b></span></Link>
    </main>
  );
}
