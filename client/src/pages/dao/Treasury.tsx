/** Treasury: where to look, and what this app can't do. It holds nothing and shows no figures of its own. */
import { Out } from "@/mission/ui";
import { Advisory } from "./parts";

export default function Treasury() {
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>Treasury</h1>
          <p>Follow the money at the VIC Foundation, the veterans’ charity HERO donates to.</p>
        </div>
      </header>
      <div className="two">
        <section className="pane key empty">
          <h2 className="!text-5xl">The foundation runs its own books</h2>
          <p>Balances, wallets and update times live on the foundation’s dashboard. This app doesn’t hold, move or check that money, and a vote here can’t spend it.</p>
          <p className="flex flex-wrap gap-2">
            <Out href="https://dashboard.vicfoundation.com" className="act">Open the dashboard</Out>
            <Out href="https://docs.vicfoundation.com" className="act ghost">Read the documents</Out>
          </p>
        </section>
        <Advisory />
      </div>
    </div>
  );
}
