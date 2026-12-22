import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">Reading Assistant</Link>
      <nav aria-label="Main navigation">
        <Link href="/read">Read</Link>
        <Link href="/learn">Learn</Link>
        <Link href="/understand">Understand</Link>
        <Link href="/settings">Settings</Link>
      </nav>
    </header>
  );
}
