/** 404 */
import "@/mission/mission.css";

export default function NotFound() {
  return (
    <main className="mc grid content-start justify-items-center px-4 py-8 sm:py-20">
      <div className="mcp w-full max-w-2xl">
        <section className="pane key empty">
          <a href="/" className="mc-brand" aria-label="HERO home"><img src="/mission/mark.webp" width={38} height={38} alt="" />HERO</a>
          <h1>That page isn’t here</h1>
          <p>The link may be old, or there’s a typo in the address. If someone sent you here to claim something, be careful, and never type your seed phrase into any site.</p>
          <p className="flex flex-wrap gap-2">
            <a href="/" className="act">Go to the front page</a>
            <a href="/dashboard" className="act ghost">Open the dashboard</a>
          </p>
        </section>
      </div>
    </main>
  );
}
