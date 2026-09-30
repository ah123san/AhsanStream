import Link from 'next/link';
export default function NotFound(){return <main className="empty-state not-found"><h1>That story isn’t here.</h1><p>The title may have moved, or this link is incorrect.</p><Link className="button primary" href="/">Back to discover</Link></main>}
