/** HERO Cards: the artwork, the ranks, and an honest word on what the cards do today. */
import { useState } from "react";
import { Play } from "lucide-react";
import { HERO_CARDS_MINT_ENABLED, MINT_PAUSED_MESSAGE } from "@/lib/securityContainment";
import { useLanguage } from "@/contexts/LanguageContext";
import { RankBadge } from "@/mission/Badge";
import { ART, GRAILS, GROUPS, RARITY, type CardArt, type Shelf } from "@/mission/cards";
import { qty } from "@/mission/format";
import { Go } from "@/mission/Go";
import { rankFor, RANKS } from "@/mission/ranks";
import { Choice, Meter, Out } from "@/mission/ui";
import { useWallet } from "@/mission/wallet";

const SHELVES = [["all", "Everything"], ["ranks", "Ranks"], ["responders", "First responders"], ["world", "Around the world"]] as const;
const MARKET = "https://app.squirrelswap.pro/#/nutters?tab=marketplace";
const MOST = Math.max(...GROUPS.map((g) => g.count));

function Card({ art }: { art: CardArt }) {
  const [playing, setPlaying] = useState(false);
  const [lost, setLost] = useState(false);
  const shape = art.shelf === "world" ? "aspect-[9/16]" : "aspect-square";
  return (
    <figure className="card">
      <div className="relative">
        {playing && art.clip ? <video className={shape} src={art.clip} autoPlay loop controls playsInline /> : lost ? (
          <div className={`${shape} grid place-items-center rounded-md border border-[var(--hair)] p-4 text-center dim`}>This picture didn’t load</div>
        ) : <img className={shape} src={art.src} alt={`${art.name}, ${art.say}`} loading="lazy" decoding="async" onError={() => setLost(true)} />}
        {art.clip && !playing && (
          <button type="button" className="act absolute bottom-3 left-3" onClick={() => setPlaying(true)}><Play className="h-4 w-4" aria-hidden="true" />Play<span className="sr-only"> the {art.name} clip, with sound</span></button>
        )}
      </div>
      <figcaption><b>{art.name}</b><small>{art.say}</small></figcaption>
    </figure>
  );
}

function Ranks() {
  const { connected, loading, holdings, failed } = useWallet();
  const hero = holdings.filter((h) => h.symbol === "HERO" && !h.staked).reduce((s, h) => s + h.amount, 0);
  const mine = connected && !loading && !failed.length ? rankFor(hero).rank : null;
  return (
    <section className="pane key">
      <h2>Six ranks</h2>
      <p className="dim pb-4">Your rank follows the HERO in your wallet. {connected && !loading ? (failed.length ? "One of the networks didn’t answer, so we can’t tell yours right now." : mine ? `You hold ${qty(hero)}, which makes you a ${mine.name}.` : `You hold ${qty(hero)}. A Private needs ${qty(RANKS[0].need)}.`) : "Connect a wallet and we’ll mark yours."}</p>
      <ul className="rows">
        {RANKS.map((r) => (
          <li key={r.name} aria-current={mine?.name === r.name || undefined} className={mine?.name === r.name ? "text-[var(--gold-type)]" : undefined}>
            <span className="flex items-center gap-4"><RankBadge rank={r} className="h-12 w-12 flex-none text-[var(--gold)]" /><span><b>{r.name}</b><small>{r.grade}</small></span></span>
            <span className="num">{r.need.toLocaleString("en-US")} HERO</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function NftCollection() {
  const [shelf, setShelf] = useState<"all" | Shelf>("all");
  const { t } = useLanguage();
  return (
    <div className="mcp">
      <header>
        <div>
          <h1>HERO Cards</h1>
          <p>Troops, first responders and warriors from history, drawn as collectible cards. 1,500 can ever exist.</p>
        </div>
        <Go href="/nft-mint" className="act ghost">Minting page</Go>
      </header>
      {/* SECURITY (row 216): card royalties go to a receiver the compromised owner controls, so no marketplace while minting is paused. */}
      {!HERO_CARDS_MINT_ENABLED ? (
        <div data-testid="marketplace-paused" role="alert" className="note">
          <b className="warned">{t(MINT_PAUSED_MESSAGE)}</b>
          <p>The card contracts on Base and PulseChain are being replaced. Don’t mint, buy or send money to the old ones, on this site or any other.</p>
        </div>
      ) : (
        <section className="pane">
          <div className="split-h"><h2>Buy or sell a card</h2><Out href={MARKET}>Open it full size</Out></div>
          <iframe src={MARKET} width="100%" height="800" className="block w-full rounded border-0" allow="clipboard-write" title="NFT Nutters marketplace" />
        </section>
      )}
      <section className="pane">
        <div className="split-h">
          <h2>The artwork</h2>
          <Choice label="Show" value={shelf} onChange={setShelf} options={SHELVES} />
        </div>
        {/* Rank art is square and the world set is tall, so each gets its own wall. */}
        <div className="grid gap-8">
          {[ART.filter((a) => a.shelf !== "world"), ART.filter((a) => a.shelf === "world")].map((set) => set.filter((a) => shelf === "all" || a.shelf === shelf)).filter((set) => set.length > 0).map((set) => (
            <div key={set[0].src} className="wall">{set.map((a) => <Card key={a.src} art={a} />)}</div>
          ))}
        </div>
      </section>
      <div className="two even">
        <div className="stack">
          <Ranks />
          <section className="pane">
            <h2>Who’s on the cards</h2>
            <p className="dim pb-4">The card list, group by group.</p>
            <div className="cmp !p-0">
              {GROUPS.map((g) => (
                <div key={g.name}>
                  <span><b>{g.name}</b><span className="num">{g.count}</span></span>
                  <Meter className="!h-2.5" tone="gold" percent={(g.count / MOST) * 100} />
                  <span className="hint">{g.desc}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="pane">
            <h2>What a card does</h2>
            <p>Today it’s art you own. The team has talked about extras for holders. None of these work yet:</p>
            <ul className="rows pt-4">
              <li><span>Lower trading fees</span><span className="tag">Planned</span></li>
              <li><span>Better staking rewards</span><span className="tag">Planned</span></li>
              <li><span>Token drops for holders</span><span className="tag">Planned</span></li>
              <li><span>Moving up in rank</span><span className="tag">Planned</span></li>
            </ul>
            <p className="hint pt-3">Buy a card because you like it, not for a promise.</p>
          </section>
        </div>
        <div className="stack">
          <section className="pane">
            <h2>The 15 headline cards</h2>
            <table>
              <thead><tr><th scope="col">Card</th><th scope="col">Number</th><th scope="col">Rarity</th></tr></thead>
              <tbody>{GRAILS.map((g) => <tr key={g.num}><td><b>{g.name}</b><small>{g.codename}</small></td><td>{g.num}</td><td>{g.rarity}</td></tr>)}</tbody>
            </table>
          </section>
          <section className="pane">
            <h2>How rare they are</h2>
            <table>
              <thead><tr><th scope="col">Rarity</th><th scope="col">Cards</th><th scope="col">Share</th></tr></thead>
              <tbody>{RARITY.map((r) => <tr key={r.name}><td><b>{r.name}</b><small>{r.frame} frame</small></td><td>{r.count.replace("~", "about ")}</td><td>{r.pct}</td></tr>)}</tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
