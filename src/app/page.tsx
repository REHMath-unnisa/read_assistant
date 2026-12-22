import Link from "next/link";

export default function Home() {
  return (
    <section>
      <h1>What do you want to do?</h1>
      <div className="choice-grid">
        <Link className="choice-card" href="/read"><span aria-hidden="true">Aa</span><strong>Read</strong><span>Open or paste study text.</span></Link>
        <Link className="choice-card" href="/learn"><span aria-hidden="true">Ab</span><strong>Learn</strong><span>Practice letters and words.</span></Link>
        <Link className="choice-card" href="/understand"><span aria-hidden="true">?</span><strong>Understand</strong><span>Find ideas in a text.</span></Link>
      </div>
    </section>
  );
}
