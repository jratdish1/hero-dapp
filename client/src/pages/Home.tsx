/**
 * The public landing page. It must stay light: no wallet, RPC or tRPC code may
 * be imported here (scripts/check-landing-bundle.mjs enforces it), and the 3D
 * coin loads on its own after the page is up.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Link } from "wouter";
import ModeSwitch from "@/components/ModeSwitch";
import { TOKEN_AUDIT_PDF_URL, TOKEN_KYC_PDF_URL } from "@/lib/external-links";
import { HERO_INCIDENT_MAINTENANCE } from "@/lib/incident-flags";
import type { CoinHandle } from "@/mission/coin3d";
import { BADGES, CONTRACTS, FOOTER, STEPS, SUPPLY, SUPPLY_TAKEN, SUPPLY_TOTAL, TOKENS, TOOLS, weave, type Side } from "@/mission/landingContent";
import { isPaused } from "@/mission/pausedPaths";
import { rankFor, RANKS } from "@/mission/ranks";
import { Go as SiteLink } from "@/mission/Go";
import "@/mission/landing.css";

const whole = (n: number) => n.toLocaleString("en-US");
const millions = (n: number) => `${(n / 1e6).toFixed(1)}M`;
const explorer = (chain: string, address: string) => `${chain === "Base" ? "https://basescan.org" : "https://scan.pulsechain.com"}/address/${address}`;

function Go({ to, className, children, label }: { to: string; className?: string; children: React.ReactNode; label?: string }) {
  return to.startsWith("http") ? (
    <a href={to} className={className} target="_blank" rel="noopener noreferrer" aria-label={label}>{children}</a>
  ) : (
    <SiteLink href={to} className={className} aria-label={label}>{children}</SiteLink>
  );
}

function Copy({ text, what }: { text: string; what: string }) {
  const [said, setSaid] = useState("Copy");
  return (
    <button
      type="button"
      className="copy"
      aria-label={`${said} ${what} address`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setSaid("Copied");
        } catch {
          setSaid("Select it");
        }
        window.setTimeout(() => setSaid("Copy"), 1600);
      }}
    >
      {said}
    </button>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);
  const links = [["#supply", "Supply"], ["#toolkit", "Toolkit"], ["#ranks", "Ranks"], ["#bootcamp", "Boot Camp"], ["#mission", "Mission"], ["#verify", "Contracts"]];
  return (
    <header className="nav">
      <a className="brand" href="#top"><img src="/mission/mark.webp" width={44} height={44} alt="" />HERO</a>
      <nav id="site-menu" aria-label="Main" className={open ? "open" : undefined} onClick={() => setOpen(false)}>
        {links.map(([h, l]) => <a key={h} href={h}>{l}</a>)}
      </nav>
      <ModeSwitch />
      <Link className="btn" href="/dashboard">Open the app</Link>
      <button type="button" className="burger" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Menu"}</button>
    </header>
  );
}

/** Gold dust. Decorative, so it stops off screen and never starts for people who asked for less motion. */
function Dust() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bits = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.7, v: 0.012 + Math.random() * 0.03, p: Math.random() * 7 }));
    let on = false;
    let last = 0;
    const fly = (t: number) => {
      if (!on) return;
      const k = c.width / c.clientWidth;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = "#f5c842";
      for (const b of bits) {
        b.y -= b.v * dt;
        if (b.y < -0.02) {
          b.y = 1.02;
          b.x = Math.random();
        }
        g.globalAlpha = (0.25 + 0.55 * Math.abs(Math.sin(t / 900 + b.p))) * Math.min(1, b.x * 1.7);
        g.beginPath();
        g.arc((b.x + Math.sin(t / 4000 + b.p) * 0.012) * c.width, b.y * c.height, b.r * k, 0, 7);
        g.fill();
      }
      requestAnimationFrame(fly);
    };
    const ro = new ResizeObserver(() => {
      const k = Math.min(devicePixelRatio || 1, 1.5);
      c.width = c.clientWidth * k;
      c.height = c.clientHeight * k;
    });
    ro.observe(c);
    const io = new IntersectionObserver((e) => {
      const go = e[0].isIntersecting;
      if (go && !on) {
        on = true;
        last = performance.now();
        requestAnimationFrame(fly);
      }
      on = go;
    });
    io.observe(c);
    return () => {
      on = false;
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="sparks" aria-hidden="true" />;
}

function Coin({ onSide, handle }: { onSide: (s: Side) => void; handle: RefObject<CoinHandle | null> }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    let mounted: CoinHandle | null = null;
    // The still image is already on screen. 3D replaces it when it's ready, and stays away if WebGL isn't there.
    void import("@/mission/coin3d")
      .then(({ mountCoin }) => (gone || !box.current ? null : mountCoin(box.current, onSide)))
      .then((h) => {
        if (gone) h?.dispose();
        else handle.current = mounted = h;
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      handle.current = null;
      mounted?.dispose();
    };
  }, [onSide, handle]);
  return (
    <div className="coin" ref={box}>
      <img src="/mission/coin.webp" width={720} height={720} fetchPriority="high" draggable={false} alt="The HERO coin: a soldier running forward over a black star, with green, blue, red and orange behind him" />
    </div>
  );
}

type Stripe = { d: string; w: number; color: string };

/** Draws each ribbon stripe from the first screen down into its bucket, to scale. */
function useFlow(ribbon: RefObject<HTMLDivElement | null>, svg: RefObject<SVGSVGElement | null>, tabs: RefObject<(HTMLButtonElement | null)[]>, stage: RefObject<HTMLDivElement | null>, token: RefObject<HTMLDivElement | null>) {
  const [flow, setFlow] = useState<{ box: string; stripes: Stripe[] }>({ box: "0 0 1 1", stripes: [] });
  useLayoutEffect(() => {
    const s = svg.current;
    const r = ribbon.current;
    if (!s || !r) return;
    const draw = () => {
      if (stage.current && token.current) stage.current.style.setProperty("--tail", `${token.current.offsetHeight + 46}px`);
      const box = s.getBoundingClientRect();
      const h = s.clientHeight;
      const small = window.innerWidth <= 820;
      const from = Array.from(r.children, (i) => i.getBoundingClientRect());
      if (!box.width || !from[0]?.width) return;
      const stripes = SUPPLY.map((p, n): Stripe => {
        const w = from[n].width;
        const x0 = from[n].left - box.left + w / 2;
        const x1 = (tabs.current?.[n]?.getBoundingClientRect().left ?? box.left) - box.left + Math.max(w, 6) / 2;
        const mid = small ? h * 0.5 : h * 0.66;
        return { color: p.color, w, d: `M${x0} -2V${small ? 10 : h * 0.18}C${x0} ${mid} ${x1} ${mid} ${x1} ${h - (small ? 26 : 34)}V${h + 1}` };
      });
      setFlow({ box: `0 0 ${box.width} ${h}`, stripes });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(s);
    ro.observe(r);
    if (token.current) ro.observe(token.current);
    return () => ro.disconnect();
  }, [ribbon, svg, tabs, stage, token]);
  return flow;
}

function Toolkit() {
  const [n, setN] = useState(() => Math.max(0, TOOLS.findIndex((t) => !!t.path && !isPaused(t.path))));
  const brief = useRef<HTMLDivElement>(null);
  const tool = TOOLS[n];
  const paused = (path?: string) => !!path && isPaused(path);
  const locked = paused(tool.path);
  const pick = (i: number) => {
    setN(i);
    if (window.innerWidth <= 820 && brief.current && brief.current.getBoundingClientRect().top < 0) brief.current.scrollIntoView({ block: "center" });
  };
  return (
    <section className="toolkit" id="toolkit">
      <div className="wrap">
        <h2>Pick a ribbon, get a tool</h2>
        <div className="kit">
          <div className="brief" ref={brief} aria-live="polite">
            <i style={{ background: weave(tool.stripes) }} />
            <h3>{tool.name}</h3>
            <p className="lede">{tool.say}</p>
            {locked ? <p className="hold">Paused while contract keys are rotated</p> : <Go className="btn" to={tool.url ?? tool.path ?? "/dashboard"}>{`Open ${tool.name}`}</Go>}
          </div>
          <div className="rack">
            {TOOLS.map((t, i) => (
              <button key={t.name} type="button" aria-pressed={i === n} className={paused(t.path) ? "off" : undefined} onClick={() => pick(i)}>
                <i style={{ background: weave(t.stripes) }} />
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Ranks() {
  const [text, setText] = useState("60,000");
  const id = useId();
  const held = Math.min(Number(text.replace(/\D/g, "")) || 0, SUPPLY_TOTAL);
  const { rank, next } = rankFor(held);
  return (
    <section className="ranks" id="ranks">
      <div className="wrap">
        <div className="split">
          <div>
            <h2>What’s your rank?</h2>
            <p>HERO Cards carry a military rank based on how much HERO your wallet holds. The collection tops out at 1,500 cards, with 555 artworks finished so far: troops from more than 50 nations, first responders and warriors from history. Minting is paused for now.</p>
          </div>
          <div className="finder">
            <label htmlFor={id}>How much HERO do you hold?</label>
            <input
              id={id}
              inputMode="numeric"
              autoComplete="off"
              value={text}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "").slice(0, 9);
                setText(d ? whole(Number(d)) : "");
              }}
            />
            <output htmlFor={id}>
              {rank ? `You’re a ${rank.name}, ${rank.grade}. ` : "Not on the ladder yet. "}
              {next ? (rank ? `${whole(next.need - held)} more HERO reaches ${next.name}.` : `${whole(next.need - held)} more HERO makes you a ${next.name}.`) : "That’s the top. Carry on."}
            </output>
          </div>
        </div>
        <ol className="ladder">
          {RANKS.map((r, n) => (
            <li key={r.name}>
              <button type="button" aria-pressed={rank?.name === r.name} style={{ "--h": `${196 + n * 22}px` } as CSSProperties} onClick={() => setText(whole(r.need))}>
                {BADGES[r.name].length > 0 ? (
                  <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
                    {BADGES[r.name].map((p, i) => <path key={i} d={p.d} transform={p.t} />)}
                  </svg>
                ) : <em>Slick sleeve</em>}
                <b>{r.name}</b>
                <span>{r.grade}</span>
                <span>{whole(r.need)} HERO</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Home() {
  const [side, setSide] = useState<Side>("HERO");
  const [bucket, setBucket] = useState(0);
  const coin = useRef<CoinHandle | null>(null);
  const ribbon = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const token = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const flow = useFlow(ribbon, svg, tabs, stage, token);
  const weft = useId();
  const onSide = useCallback((s: Side) => setSide(s), []);
  const part = SUPPLY[bucket];
  const most = useMemo(() => Math.max(...part.rows.map((r) => r[1])), [part]);

  const turnTabs = (e: React.KeyboardEvent, n: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const to = (n + step + SUPPLY.length) % SUPPLY.length;
    setBucket(to);
    tabs.current[to]?.focus();
  };

  return (
    <div className="hb">
      <a className="skip" href="#main">Skip to content</a>
      <div className="hero" id="top">
        <Dust />
        <Nav />
        <main id="main" className="front">
          <div className="pitch">
            <h1>The challenge coin, on chain</h1>
            <p className="lede">HERO is a crypto token on PulseChain and Base, built by a Marine veteran for veterans and first responders.</p>
            <p className="acts">
              <Link className="btn" href="/dashboard">Open the dashboard</Link>
              <a className="link" href="#bootcamp">New here? Start Boot Camp</a>
            </p>
          </div>
          <div className="stage" ref={stage}>
            <div className="rings" aria-hidden="true" />
            <div className="ribbon" ref={ribbon} aria-hidden="true">
              {SUPPLY.map((p) => <i key={p.key} style={{ flex: `${p.amount} 0 0`, background: p.color }} />)}
            </div>
            <Coin onSide={onSide} handle={coin} />
            <button type="button" className="flip" onClick={() => (coin.current ? coin.current.flip() : setSide((s) => (s === "HERO" ? "VETS" : "HERO")))}>
              {side === "HERO" ? "Flip to VETS" : "Flip to HERO"}
            </button>
          </div>
          <div className="token" ref={token} aria-live="polite">
            <h2>{side}</h2>
            <p>{TOKENS[side].say}</p>
            {TOKENS[side].at.map(([chain, address]) => (
              <div className="addr" key={address}>
                <b>{chain}</b>
                <code>{address}</code>
                <Copy text={address} what={`${side} ${chain}`} />
              </div>
            ))}
          </div>
        </main>
      </div>

      <section className="supply" id="supply">
        <div className="wrap flowgrid">
          <svg className="flow" ref={svg} viewBox={flow.box} aria-hidden="true">
            <defs>
              <pattern id={weft} width="4" height="4" patternUnits="userSpaceOnUse">
                <path d="M0 .5H4" stroke="#000" strokeOpacity=".2" />
                <path d="M0 1.5H4" stroke="#fff" strokeOpacity=".1" />
              </pattern>
            </defs>
            <g fill="none">
              {flow.stripes.map((s, i) => <path key={`s${i}`} d={s.d} className="under" strokeWidth={s.w} transform="translate(5 7)" />)}
              {flow.stripes.map((s, i) => (
                <g key={i}>
                  <path d={s.d} stroke={s.color} strokeWidth={s.w + 0.6} />
                  <path d={s.d} stroke={`url(#${weft})`} strokeWidth={s.w} />
                </g>
              ))}
            </g>
          </svg>
          <div className="say">
            <h2>That ribbon is the supply</h2>
            <p>Every stripe is drawn to scale. Follow it down to see where all 100 million PulseChain HERO sit.</p>
          </div>
          <div className="buckets" role="tablist" aria-label="Where HERO sits">
            {SUPPLY.map((p, n) => (
              <button
                key={p.key}
                ref={(b) => { tabs.current[n] = b; }}
                type="button"
                role="tab"
                id={`tab-${p.key}`}
                aria-controls="ledger"
                aria-selected={n === bucket}
                tabIndex={n === bucket ? 0 : -1}
                style={{ "--c": p.color } as CSSProperties}
                onClick={() => setBucket(n)}
                onKeyDown={(e) => turnTabs(e, n)}
              >
                <b>{millions(p.amount)}</b>
                <span>{p.label}</span>
              </button>
            ))}
          </div>
          <div className="ledger" id="ledger" role="tabpanel" tabIndex={0} aria-labelledby={`tab-${part.key}`} style={{ "--c": part.color } as CSSProperties}>
            <div>
              <h3>{whole(part.amount)} HERO</h3>
              <p>{part.say}</p>
            </div>
            <ul>
              {part.rows.map(([name, amount, address]) => (
                <li key={address}>
                  <a href={explorer("PulseChain", address)} target="_blank" rel="noopener noreferrer" title={address}>{name}</a>
                  <i style={{ width: `${(amount / most) * 100}%` }} />
                  <b>{whole(amount)}</b>
                </li>
              ))}
            </ul>
          </div>
          <p className="fine">{SUPPLY_TAKEN}</p>
        </div>
      </section>

      <Toolkit />
      <Ranks />

      <section className="camp" id="bootcamp">
        <div className="wrap">
          <h2>Boot Camp: five steps, no experience needed</h2>
          <ol className="steps">
            {STEPS.map(([title, say, watch]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{say}</p>
                <small><b>Watch for: </b>{watch}</small>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mission" id="mission">
        <div className="photo"><img src="/mission/formation.webp" width={1785} height={429} loading="lazy" alt="A soldier, a firefighter, a police officer and a rescue worker stand in front of an American flag at sunset" /></div>
        <div className="wrap">
          <h2>The mission is people</h2>
          <p className="lede">VIC Foundation is a 501(c)(3) nonprofit founded by a United States Marine Corps veteran. HERO and VETS are its community tokens.</p>
          <dl className="programs">
            <div><dt>Direct Action Fund</dt><dd>Emergency money for veterans and first responders facing sudden hardship.</dd></div>
            <div><dt>Crypto Literacy Initiative</dt><dd>Free lessons on blockchain and crypto for veterans.</dd></div>
            <div><dt>Community Connect</dt><dd>Mentoring, events and peer support between veterans, first responders and their neighbors.</dd></div>
          </dl>
          <p className="acts">
            <Go className="btn" to="https://vicfoundation.com/#donate">Donate to VIC Foundation</Go>
            <Go className="link" to="https://vicfoundation.com/#programs">Read about the programs</Go>
          </p>
          <p className="fine">Buying HERO or VETS is not a donation. To give, use the Foundation’s donation page.</p>
        </div>
      </section>

      <section className="verify" id="verify">
        <div className="wrap">
          <div className="split">
            <h2>Don’t take our word for it</h2>
            <p>Fake tokens copy names and logos. They can’t copy an address. Match every character before you sign anything.</p>
          </div>
          <ul className="contracts">
            {CONTRACTS.map(([name, chain, address]) => (
              <li key={address}>
                <b>{name}</b>
                <span>{chain}</span>
                <code>{address}</code>
                <Go className="link" to={explorer(chain, address)} label={`View ${name} on ${chain}`}>View</Go>
                <Copy text={address} what={`${name} ${chain}`} />
              </li>
            ))}
          </ul>
          <p className="proof">
            <Go className="link" to={TOKEN_AUDIT_PDF_URL}>SpyWolf token audit, November 2025</Go>
            <Go className="link" to={TOKEN_KYC_PDF_URL}>SpyWolf KYC certificate</Go>
            <Go className="link" to="https://github.com/jratdish1/hero-dapp">Source code on GitHub</Go>
            <Go className="link" to="https://docs.vicfoundation.com/">Whitepaper</Go>
          </p>
        </div>
      </section>

      <footer>
        <div className="wrap">
          <div className="foot">
            {Object.entries(FOOTER).map(([title, links]) => (
              <div key={title}>
                <h3>{title}</h3>
                {links.map(([label, to]) => <Go key={label} to={to}>{label}</Go>)}
              </div>
            ))}
          </div>
          <p className="fine">Nothing here is financial advice. Crypto prices swing hard and you can lose everything you put in. Never share your seed phrase with anyone, including us.</p>
          <p className="fine">© 2026 VIC Foundation, a 501(c)(3) nonprofit organization.</p>
        </div>
        <div className="hem" aria-hidden="true" />
      </footer>
    </div>
  );
}
