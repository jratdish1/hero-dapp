{
const M = window.MARKET, H = window.HERO, $ = id => document.getElementById(id), root = $("mc"), box = $("flow-box");
const paused = H.trading !== "live";
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* ---- numbers people can read ---- */
const usd = v => v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qty = v => v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1000 ? Math.round(v).toLocaleString("en-US") : v >= 1 ? v.toFixed(2) : v === 0 ? "0" : v.toPrecision(3);
const group = s => { const m = String(s).replace(/[^\d.]/g, "").match(/^(\d*)(\.\d*)?/); return m[1] ? (+m[1]).toLocaleString("en-US") + (m[2] || "") : m[2] ? "0" + m[2] : ""; };
const pct = (v, d = 1) => Math.abs(v).toFixed(d) + "%";
const move = v => `<span class="num ${v > .005 ? "up" : v < -.005 ? "down" : "flat"}">${pct(v)}</span>`;

/* ---- state ---- */
const NET = { pulse: { name: "PulseChain", gas: "PLS", fee: .0029, lp: .0029 * .76, wait: "PulseChain adds a block about every 10 seconds." }, base: { name: "Base", gas: "ETH", fee: .003, lp: .003, wait: "Base adds a block about every 2 seconds." } };
const TOK = { HERO: ["#e2b53c", "HERO"], VETS: ["#c8ccd4", "VETS"], PLS: ["#43c0b6", "Pulse"], DAI: ["#d9a066", "Dollar coin"], ETH: ["#9fb0c9", "Ether"] };
const fresh = () => ({ chain: "pulse", wallet: true, slip: 1, bal: { pulse: { HERO: 1250000, VETS: 18500, PLS: 9400000, DAI: 42.1 }, base: { HERO: 900000, ETH: .031 } },
  lp: { hp: 54.6, hx: 30.05 }, due: 3.18, log: ["Added HERO / PLS to the farm", "Swapped 2.00M PLS for HERO", "Claimed 2.90 DAI"], from: "PLS", to: "HERO", amt: "", pool: "hp", put: "", dcaAmt: "8,000,000", dcaN: 5, sort: "tvl", dcaEvery: "day", off: -8 });
let st = fresh();
const key = (t, c = st.chain) => c === "base" && t === "HERO" ? "bHERO" : t;
const px = (t, c) => M.px[key(t, c)], chg = (t, c) => M.chg[key(t, c)], hist = (t, c) => M.hist[key(t, c)] || Array(30).fill(M.px[t]);
const pools = () => M.pools.filter(p => p.chain === st.chain);
const num = s => { const v = parseFloat(String(s).replace(/,/g, "")); return isFinite(v) && v > 0 ? v : 0; };

/* ---- constant-product swap math on real reserves ---- */
const hop = (p, from, amt) => {
  const fee = NET[p.chain].fee, [x, y] = p.a === from ? [p.ra, p.rb] : [p.rb, p.ra], inn = amt * (1 - fee), out = y * inn / (x + inn);
  return { out, to: p.a === from ? p.b : p.a, impact: 1 - (out / inn) / (y / x), pool: p };
};
const quote = (from, to, amt) => {
  if (!amt || from === to) return null;
  const best = l => l.sort((a, b) => b.out - a.out)[0];
  const direct = best(pools().filter(p => [p.a, p.b].includes(from) && [p.a, p.b].includes(to)).map(p => hop(p, from, amt)));
  if (direct) return { out: direct.out, impact: direct.impact, via: [direct.pool] };
  const mid = NET[st.chain].gas, one = best(pools().filter(p => [p.a, p.b].includes(from) && [p.a, p.b].includes(mid)).map(p => hop(p, from, amt)));
  if (!one) return null;
  const two = best(pools().filter(p => [p.a, p.b].includes(mid) && [p.a, p.b].includes(to)).map(p => hop(p, mid, one.out)));
  return two ? { out: two.out, impact: 1 - (1 - one.impact) * (1 - two.impact), via: [one.pool, two.pool] } : null;
};
const grade = i => i < .01 ? ["var(--up)", "Low"] : i < .03 ? ["var(--gold)", "Fair"] : i < .08 ? ["var(--warn)", "High"] : ["var(--down)", "Very high"];

/* ---- worth over time: real prices on the wallet's balances ---- */
const lpWorth = (p, d) => { const a = hist(p.a, p.chain), b = M.hist[p.b]; return b ? Math.sqrt(a[d] * b[d]) / Math.sqrt(a[29] * b[29]) : a[d] / a[29]; };
const rows = () => Object.entries(st.bal).flatMap(([c, b]) => Object.entries(b).filter(([, q]) => q > 0).map(([t, q]) => ({ c, t, q, v: q * px(t, c), ch: chg(t, c) }))).sort((a, b) => b.v - a.v);
const lps = () => Object.entries(st.lp).filter(([, v]) => v > 0).map(([id, v]) => { const p = M.pools.find(x => x.id === id), b = M.chg[p.b] ?? 0; return { p, v, ch: (Math.sqrt((1 + chg(p.a, p.chain) / 100) * (1 + b / 100)) - 1) * 100 }; });
const worth = () => {
  const all = [...rows(), ...lps()], now = all.reduce((s, r) => s + r.v, 0) + st.due, was = all.reduce((s, r) => s + r.v / (1 + r.ch / 100), 0) + st.due;
  const line = Array.from({ length: 30 }, (_, d) => rows().reduce((s, r) => s + r.q * (d === 29 ? px(r.t, r.c) : hist(r.t, r.c)[d]), 0) + lps().reduce((s, l) => s + l.v * lpWorth(l.p, d), 0) + st.due);
  return { now, ch: (now / was - 1) * 100, diff: now - was, line };
};
const yieldOf = p => p.vol * NET[p.chain].lp * 365 / p.tvl;

/* ---- drawing ---- */
const path = (v, w, h, pad = 3) => { const lo = Math.min(...v), hi = Math.max(...v), s = hi - lo || 1; return v.map((y, i) => [i / (v.length - 1) * w, h - pad - (y - lo) / s * (h - pad * 2)]); };
const spark = v => { const p = path(v, 200, 34), up = v.at(-1) >= v[0]; return `<svg class="spark" viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true"><path d="M${p.map(q => q.map(n => n.toFixed(1)).join(" ")).join("L")}" fill="none" stroke="var(--${up ? "up" : "down"})" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
const area = v => { const p = path(v, 600, 150, 8), d = "M" + p.map(q => q.map(n => n.toFixed(1)).join(" ")).join("L"); return `<svg class="area" viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="Wallet value over 30 days, from ${usd(v[0])} to ${usd(v.at(-1))}"><defs><linearGradient id="au" x2="0" y2="1"><stop stop-color="#e2b53c" stop-opacity=".42"/><stop offset="1" stop-color="#e2b53c" stop-opacity="0"/></linearGradient></defs><path d="${d}L600 150L0 150Z" fill="url(#au)"/><path d="${d}" fill="none" stroke="#f5c842" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="axis"><span>30 days ago: ${usd(v[0])}</span><span>Now</span></div>`; };
const I = { overview: "M3 13h7V3H3zM14 21h7V11h-7zM3 21h7v-4H3zM14 7h7V3h-7z", swap: "M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7", stake: "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5", portfolio: "M3 7h18v13H3zM3 7l3-4h12l3 4M16 13.5h2", dca: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.5 2", limits: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 1v4M12 19v4M1 12h4M19 12h4", approvals: "M12 3l8 3v6c0 5-3.4 8-8 9.500C7.400 20 4 17 4 12V6zM8.500 12l2.500 2.500 4.500-5", more: "M5 12h.01M12 12h.01M19 12h.01", back: "M19 12H5M11 6l-6 6 6 6", turn: "M8 4v16M8 20l-4-4M16 20V4M16 4l4 4" };
const ico = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"${k === "more" ? ' style="stroke-width:3.5"' : ""}><path d="${I[k]}"/></svg>`;
const mark = t => t === "HERO" ? `<img src="art/mark.webp" width="34" height="34" alt="">` : `<i style="--c:${TOK[t]?.[0] || "#8d929d"}">${esc(t[0])}</i>`;
const tok = (t, sub, name) => `<span class="tok">${mark(t)}<span>${esc(name || t)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></span>`;

const VIEWS = { overview: "Overview", swap: "Swap", stake: "Stake", portfolio: "Portfolio", dca: "Repeat buys", limits: "Limits", approvals: "Approvals" };
let view = "overview", menu = false;

/* ---- pieces ---- */
const table = (head, body) => `<table><thead><tr>${head.map(h => `<th scope="col"${h[1] ? ` class="${h[1]}"` : ""}>${h[0]}</th>`).join("")}</tr></thead><tbody>${body.join("")}</tbody></table>`;
const holdings = () => table([["Token"], ["Amount"], ["Value"], ["24 hours", "hide"]], rows().map(r => `<tr><td>${tok(r.t, NET[r.c].name)}</td><td>${qty(r.q)}</td><td>${usd(r.v)}</td><td class="hide">${move(r.ch)}</td></tr>`));
/* a 50/50 pool is worth the square root of the price move, so a halved price leaves 70.7% */
const positions = () => lps().length ? table([["Pool"], ["Value"], ["Fees per year"], ["If HERO halves"]], lps().map(({ p, v, ch }) => { const s = v / p.tvl; return `<tr><td>${tok(p.a, `${qty(p.ra * s)} ${p.a} + ${qty(p.rb * s)} ${p.b}`, `${p.a} / ${p.b}`)}</td><td>${usd(v)}<small>${move(ch)}</small></td><td>${usd(v * yieldOf(p))}<small>${pct(yieldOf(p) * 100)}</small></td><td>${usd(p.a === "HERO" ? v * Math.SQRT1_2 : v)}<small>${p.a === "HERO" ? "worth " + usd(v * (1 - Math.SQRT1_2)) + " less" : "no HERO in it"}</small></td></tr>`; })) : `<p class="dim">No pool positions yet. <a href="#stake">See the pools</a></p>`;
const swapPane = full => {
  const have = st.wallet ? st.bal[st.chain][st.from] || 0 : 0, list = st.chain === "pulse" ? ["PLS", "HERO", "VETS"] : ["ETH", "HERO"];
  const pick = (id, v) => `<select id="${id}" aria-label="${id === "sw-from" ? "Pay with" : "Receive"}">${list.map(t => `<option${t === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  return `<section class="pane key" id="swap-pane"><h2>${full ? "Swap tokens" : "Quick swap"}</h2>
    <div class="leg"><div><label for="sw-amt">You pay</label><span class="lab num">${st.wallet ? "Balance " + qty(have) : "No wallet"}</span></div><div><input id="sw-amt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(st.amt)}">${pick("sw-from", st.from)}</div><span class="lab num" id="sw-in"></span>
      <div class="quick">${[25, 50, 75, 100].map(p => `<button type="button" data-part="${p}">${p === 100 ? "Max" : p + "%"}</button>`).join("")}</div></div>
    <button class="turn" type="button" id="sw-turn" aria-label="Switch direction">${ico("turn")}</button>
    <div class="leg"><div><span class="lab">You get, about</span></div><div><output id="sw-out" class="num">0</output>${pick("sw-to", st.to)}</div><span class="lab num" id="sw-val"></span></div>
    <div id="sw-risk"></div><dl class="facts" id="sw-facts"></dl>
    <button class="act big" type="button" id="sw-go"></button>${paused ? `<p class="why">Real swaps are off during the security pause. This is practice.</p>` : ""}</section>`;
};
const paintSwap = () => {
  if (!$("sw-amt")) return;
  const a = num(st.amt), q = quote(st.from, st.to, a), have = st.bal[st.chain][st.from] || 0, inn = a * px(st.from), go = $("sw-go");
  $("sw-in").textContent = a ? usd(inn) : "";
  $("sw-out").textContent = q ? qty(q.out) : "0";
  $("sw-val").textContent = q ? "Worth " + usd(q.out * px(st.to)) : "";
  if (q) {
    const [c, w] = grade(q.impact), lost = Math.max(0, inn - q.out * px(st.to));
    $("sw-risk").innerHTML = `<div class="gauge" style="--g:${c}"><b><span>Price impact</span><span>${w}, ${pct(q.impact * 100, 2)}</span></b><div class="t"><i style="width:${Math.min(100, 4 + q.impact * 480)}%"></i></div><p>${q.impact < .01 ? "The pool can handle this size." : `This swap pushes the price against you. Fees included, it costs about ${usd(lost)}.`}${q.impact >= .03 ? ` <a href="#dca">Split it into smaller buys</a>` : ""}</p></div>`;
    $("sw-facts").innerHTML = [["You’ll get at least", `${qty(q.out * (1 - st.slip / 100))} ${st.to}`], ["Route", `${q.via.map(p => p.dex).filter((x, i, l) => l.indexOf(x) === i).join(", ")}${q.via.length > 1 ? ", through " + NET[st.chain].gas : ""}`], ["Pool fee", usd(inn * (1 - (1 - NET[st.chain].fee) ** q.via.length))]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("") + `<div style="align-items:center"><dt>Price can slip by</dt><dd class="chips">${[.5, 1, 3].map(s => `<button type="button" data-slip="${s}" aria-pressed="${s === st.slip}">${s}%</button>`).join("")}</dd></div>`;
  } else { $("sw-risk").innerHTML = ""; $("sw-facts").innerHTML = `<div><dt>${st.from === st.to ? "Pick two different tokens." : "Enter an amount to see the real cost before you sign."}</dt></div>`; }
  const over = a > have * 1.0000001;
  go.disabled = !st.wallet ? false : !q || over;
  go.textContent = !st.wallet ? "Use the demo wallet" : over ? `Not enough ${st.from}` : !q ? "Enter an amount" : (paused ? "Practice this swap" : "Review swap");
};

const poolSay = () => { const p = M.pools.find(x => x.id === st.pool), a = num(st.put) || 100, y = yieldOf(p); return `<p class="say2">${usd(a)} here earns about ${usd(a * y)} a year from trading fees.</p><p class="hint">That’s ${pct(y * 100)} a year at the last 24 hours of volume. ${p.farm ? "Staking the pool token in HERO’s farm adds rewards on top. That rate is read from the farm contract when a real wallet connects, so we don’t guess at it here." : "HERO’s own farm doesn’t cover this pool."}</p>`; };

const known = [["PulseX V2 router", "0x165C3410fC91EF562C50559f7d2289fEbed552d9"], ["PulseX V1 router", "0x98bf93ebf5c380C0e6Ae8e192A7e2AE08edAcc02"]];

/* ---- screens ---- */
const head = (t, s) => `<header><div><h1>${t}</h1>${s ? `<p>${s}</p>` : ""}</div>${st.wallet ? `<span class="demo">Demo wallet: sample balances, real prices</span>` : ""}</header>`;
const noWallet = what => `<section class="pane key empty"><h1>${what}</h1><p>Connect a wallet and this fills in on its own. Want to look around first? The demo wallet uses sample balances at real prices, and nothing you do with it touches a blockchain.</p><button class="act" type="button" data-demo>Use the demo wallet</button><a href="#bootcamp">Never had a wallet? Start Boot Camp</a></section>`;
const market = () => {
  const hc = st.chain, t2 = hc === "pulse" ? "VETS" : "ETH", main = NET[hc].gas, q = quote(main, "HERO", 100 / px(main)), [c, w] = grade(q.impact);
  const per = t => t === "ETH" ? [usd(px(t)), "per ETH"] : t === "VETS" ? [usd(px(t) * 1000), "per 1,000 VETS"] : [usd(px("HERO") * 1e6), "per million HERO"];
  return `${["HERO", t2].map(t => `<section class="pane kpi"><span>${t} price</span><b class="num">${per(t)[0]}</b><span class="chg"><span class="dim">${per(t)[1]}</span><span>${move(chg(t))} <span class="dim">today</span></span></span>${spark(hist(t))}</section>`).join("")}
  <section class="pane kpi"><span>Price impact of a $100 buy</span><b class="num" style="color:${c}">${w}, ${pct(q.impact * 100)}</b><span class="dim">HERO pools are small. Trade in small bites.</span></section>`;
};
const screens = {
  overview() {
    if (!st.wallet) return noWallet("See everything you hold in one place") + `<div class="kpis four">${market()}</div>`;
    const w = worth();
    return head("Overview") + `<div class="two"><div class="stack"><section class="pane"><span class="dim">Everything you hold</span><div class="total num">${usd(w.now)}</div><p>${move(w.ch)} <span class="dim">today, ${w.diff < 0 ? "down" : "up"} ${usd(Math.abs(w.diff))}</span></p>${area(w.line)}</section>
      <div class="kpis"><section class="pane kpi"><span>Ready to claim</span><b class="num">${usd(st.due)}</b><button class="act${st.due ? "" : " ghost"}" type="button" id="claim"${st.due ? "" : " disabled"}>${st.due ? "Claim DAI" : "All claimed"}</button></section>${market()}</div>
      <section class="pane"><h2>Working for you</h2>${positions()}</section></div>
      <div class="stack side">${swapPane(false)}<section class="pane"><h2>Recent moves</h2><ul class="log">${st.log.slice(0, 4).map(l => `<li><span>${esc(l)}</span></li>`).join("")}</ul></section></div></div>`;
  },
  swap() { return head("Swap", "See what it really costs before you sign.") + `<div class="two keep">${swapPane(true)}<div class="stack"><section class="pane"><h2>Why size matters here</h2><p class="dim">The same buy of HERO, at three sizes. Smaller buys keep more of your money.</p><div class="cmp" style="padding-top:16px">${[25, 100, 400].map(d => { const g = NET[st.chain].gas, q = quote(g, "HERO", d / px(g)), [c] = grade(q.impact); return `<div style="--g:${c}"><span><b>$${d}</b><span class="num">you get ${usd(q.out * px("HERO"))}</span></span><div class="t"><i style="width:${q.out * px("HERO") / d * 100}%"></i></div></div>`; }).join("")}</div></section><section class="pane"><h2>${NET[st.chain].name} pools</h2>${table([["Pool"], ["In the pool"], ["24h volume"]], pools().map(p => `<tr><td>${tok(p.a, p.dex, `${p.a} / ${p.b}`)}</td><td>${usd(p.tvl)}</td><td>${usd(p.vol)}</td></tr>`))}</section></div></div>`; },
  stake() {
    const list = pools().filter(p => p.dex !== "Aerodrome").sort((a, b) => st.sort === "fees" ? yieldOf(b) - yieldOf(a) : b[st.sort] - a[st.sort]); if (!list.some(p => p.id === st.pool)) st.pool = list[0].id;
    const p = M.pools.find(x => x.id === st.pool), max = st.wallet ? Math.min((st.bal[p.chain][p.a] || 0) * px(p.a, p.chain), (st.bal[p.chain][p.b] || 0) * (M.px[p.b] || 0)) * 2 : 0;
    return head("Stake", "Fill a pool and share the trading fees.") + `<div class="two keep"><section class="pane"><div class="split-h"><h2>Pick a pool</h2><div class="chips" role="group" aria-label="Sort pools">${[["tvl", "Biggest"], ["vol", "Busiest"], ["fees", "Best fees"]].map(([k, l]) => `<button type="button" data-sort="${k}" aria-pressed="${k === st.sort}">${l}</button>`).join("")}</div></div><div class="pools">${list.map(q => `<button type="button" data-pool="${q.id}" aria-pressed="${q.id === st.pool}"><span>${tok(q.a, q.dex, `${q.a} / ${q.b}`)}</span><span>${usd(q.tvl)}<small>in the pool</small></span><span class="hide">${usd(q.vol)}<small>24h volume</small></span><span>${pct(yieldOf(q) * 100)}<small>fees per year</small></span></button>`).join("")}</div></section>
    <section class="pane key"><h2>${esc(p.a)} / ${esc(p.b)}</h2><div class="leg"><div><label for="put">Put in, in dollars</label><span class="lab num">${st.wallet ? "You can add " + usd(max) : "No wallet"}</span></div><input id="put" inputmode="decimal" autocomplete="off" placeholder="100" value="${esc(st.put)}"><div class="quick">${[25, 50, 75, 100].map(x => `<button type="button" data-put="${(max * x / 100).toFixed(2)}">${x === 100 ? "Max" : x + "%"}</button>`).join("")}</div></div>
    <div id="pool-say" style="display:grid;gap:10px;padding:18px 0">${poolSay()}</div><div class="gauge" style="--g:var(--warn);margin:0 0 16px"><b><span>The catch</span></b><p>If one token doubles against the other, you end up with 5.7% less than if you’d just held both. Fees have to beat that.</p></div>
    <button class="act big" type="button" id="put-go">${!st.wallet ? "Use the demo wallet" : paused ? "Practice adding" : "Add to pool"}</button>${paused ? `<p class="why">Real deposits are off during the security pause.</p>` : ""}</section></div>`;
  },
  portfolio() {
    if (!st.wallet) return noWallet("Your portfolio starts here");
    const hero = st.bal.pulse.HERO + st.bal.base.HERO, r = [...H.ranks].reverse().find(x => hero >= x[2]), n = H.ranks[H.ranks.indexOf(r) + 1], w = worth();
    return head("Portfolio", `${usd(w.now)} across PulseChain and Base`) + `<div class="two keep"><section class="pane"><h2>Tokens</h2>${holdings()}</section><div class="stack"><section class="pane key"><span class="dim">Your rank</span><p class="say2" style="font-size:46px;color:var(--gold-hi);padding:6px 0">${r ? r[0] : "Recruit"}</p><p>${qty(hero)} HERO held.${n ? ` ${qty(n[2] - hero)} more reaches ${n[0]}.` : ""}</p><div class="gauge" style="--g:var(--gold);padding:12px 0 0;background:none"><div class="t"><i style="width:${n ? hero / n[2] * 100 : 100}%"></i></div></div></section><section class="pane"><h2>In pools</h2>${positions()}</section></div></div>`;
  },
  dca() {
    const g = NET[st.chain].gas, a = num(st.dcaAmt), n = st.dcaN, all = quote(g, "HERO", a), one = quote(g, "HERO", a / n), k = "HERO";
    const bar = (l, q, x) => { const got = q ? q.out * x : 0, c = x > 1 ? "var(--gold)" : "var(--steel)", top = a / (px(k) / px(g)); return `<div style="--g:${c}"><span><b>${l}</b><span class="num">${qty(got)} HERO</span></span><div class="t"><i style="width:${top ? got / top * 100 : 0}%"></i></div><span class="dim"><span>${q ? pct(q.impact * 100) : "0%"} price impact${x > 1 ? " each time" : ""}</span></span></div>`; };
    const extra = all && one ? one.out * n - all.out : 0;
    return head("Repeat buys", "Spread one big buy over time and move the price less.") + `<div class="two keep"><section class="pane key"><h2>Your plan</h2><div class="leg"><div><label for="dca-amt">Total to spend</label><span class="lab num">${usd(a * px(g))}</span></div><div><input id="dca-amt" inputmode="numeric" autocomplete="off" value="${esc(st.dcaAmt)}"><b>${g}</b></div></div>
      <div style="padding:18px 0 4px"><label for="dca-n">Split into <b class="num">${n} buys</b></label><input id="dca-n" type="range" min="2" max="20" value="${n}"></div><div class="chips" role="group" aria-label="How often">${["hour", "day", "week"].map(e => `<button type="button" data-every="${e}" aria-pressed="${e === st.dcaEvery}">Every ${e}</button>`).join("")}</div>
      <p class="say2" style="padding:22px 0 16px">${qty(a / n)} ${g} every ${st.dcaEvery}, done in ${n} ${st.dcaEvery}s.</p><button class="act big" type="button" id="dca-go">${!st.wallet ? "Use the demo wallet" : paused ? "Practice this plan" : "Start the plan"}</button>${paused ? `<p class="why">Real plans are off during the security pause.</p>` : ""}</section>
      <section class="pane"><h2>All at once, or split up</h2><div class="cmp">${bar("All at once", all, 1)}${bar(n + " buys", one, n)}</div><p class="say2" style="padding:16px 0 8px">${extra > 0 ? `Splitting gets you about ${qty(extra)} more HERO.` : "Enter an amount to compare."}</p><p class="hint">Assumes the price returns to today’s level between buys. If HERO climbs while you wait, splitting can cost you more.</p></section></div>`;
  },
  limits() {
    const now = px("HERO"), aim = now * (1 + st.off / 100), h = hist("HERO"), hit = h.filter(v => st.off < 0 ? v <= aim : v >= aim).length;
    return head("Limits", "Name your price and wait for it.") + `<div class="two keep"><section class="pane"><h2>HERO on ${NET[st.chain].name}, last 30 days</h2><svg class="big-chart" id="lim" role="img" aria-label="HERO daily price for 30 days with your target line"></svg><div class="axis"><span>Nov 28</span><span>Today</span></div></section>
      <section class="pane key"><h2>${st.off < 0 ? "Buy when it drops" : "Sell when it climbs"}</h2><label for="off">Target: <b class="num">${usd(aim * 1e6)} per million HERO</b></label><input id="off" type="range" min="-40" max="60" value="${st.off}"><p class="say2" style="padding:12px 0">${pct(st.off, 0)} ${st.off < 0 ? "below" : "above"} today’s ${usd(now * 1e6)}.</p><p class="dim" style="padding-bottom:18px">HERO closed at or ${st.off < 0 ? "below" : "above"} this price on ${hit} of the last 30 days. That’s history, not a forecast.</p>
      <button class="act big" type="button" id="lim-go"${st.chain === "base" && st.wallet ? " disabled" : ""}>${!st.wallet ? "Use the demo wallet" : st.chain === "base" ? "PulseChain only for now" : paused ? "Practice this order" : "Place order"}</button>${paused ? `<p class="why">Real orders are off during the security pause.</p>` : ""}</section></div>`;
  },
  approvals() {
    return head("Approvals", "Know who can spend your tokens.") + `<div class="two keep"><section class="pane key"><h2>Check your real wallet now</h2><p class="say2" style="padding-bottom:12px">Every approval you’ve ever signed stays open until you close it.</p><p class="dim" style="padding-bottom:20px">We don’t show sample approvals here, because a fake warning is worse than none. Until this page reads your wallet live, use Revoke.cash. It’s independent and shows approvals chain by chain.</p><a class="act" href="https://revoke.cash/">Open Revoke.cash</a></section>
      <section class="pane"><h2>Contracts you may recognize</h2><p class="dim" style="padding-bottom:8px">These are PulseX’s own routers, so they show up if you’ve swapped on PulseChain. Look hard at anything else.</p><ul class="known">${known.map(([n, a]) => `<li><b>${n}</b><code>${a}</code><button class="copy" type="button" data-copy="${a}">Copy</button></li>`).join("")}</ul><div class="gauge" style="--g:var(--warn);margin-top:18px"><b><span style="color:var(--warn)">Revoke these if you see them</span></b><p>The old HERO Cards contracts: ${H.avoid.map(([, c, a]) => `<code>${a}</code> on ${c}`).join(" and ")}.</p></div></section></div>`;
  }
};
const drawLimit = () => {
  const s = $("lim"); if (!s) return;
  const w = s.clientWidth, h = s.clientHeight, v = hist("HERO"), aim = px("HERO") * (1 + st.off / 100), lo = Math.min(...v, aim) * .97, hi = Math.max(...v, aim) * 1.03, y = n => h - 8 - (n - lo) / (hi - lo) * (h - 16), x = i => i / 29 * w;
  const lab = y(aim) < 34 ? y(aim) + 22 : y(aim) - 9;
  s.setAttribute("viewBox", `0 0 ${w} ${h}`);
  s.innerHTML = `<path d="M${v.map((n, i) => x(i).toFixed(1) + " " + y(n).toFixed(1)).join("L")}" fill="none" stroke="#f4f1e8" stroke-width="2.5"/><path d="M0 ${y(aim)}H${w}" stroke="#f5c842" stroke-width="2" stroke-dasharray="7 6"/><text x="2" y="${lab}" fill="#f5c842" font-size="15" font-weight="600">Your price, ${usd(aim * 1e6)}</text><circle cx="${w - 5}" cy="${y(v[29])}" r="5" fill="#f4f1e8"/>`;
};
const chartRO = new ResizeObserver(drawLimit);

const render = keep => {
  const f = keep && document.activeElement?.id, pos = f && document.activeElement.selectionStart, w = worth();
  root.innerHTML = `<div class="bar"><a class="brand" href="#top" aria-label="HERO home"><img src="art/mark.webp" alt="">HERO</a><div class="seg" role="group" aria-label="Network">${Object.entries(NET).map(([k, n]) => `<button type="button" data-net="${k}" aria-pressed="${k === st.chain}">${n.name}</button>`).join("")}</div>
    <div class="sum num">${st.wallet ? `<b>${usd(w.now)}</b><span>${move(w.ch)} <span class="dim" style="display:inline">today</span></span>` : `<span class="dim">Prices as of<br>${M.at}</span>`}</div><button class="act${st.wallet ? " ghost" : ""}" type="button" data-demo>${st.wallet ? "Leave demo" : "Demo wallet"}</button></div>
  <div class="shell"><nav class="rail" aria-label="Mission Control">${Object.entries(VIEWS).map(([k, n]) => `<a href="#${k}"${k === view ? ' aria-current="page"' : ""}>${ico(k)}${n}</a>`).join("")}<a class="back" href="#top">${ico("back")}Main site</a></nav>
  <main class="deck">${screens[view]()}<div class="trust"><a href="https://spywolf.co/audits/HERO_0x35a51Dfc82032682E4Bda8AAcA87B9Bc386C3D27(PULSE).pdf">${ico("approvals")}Token audit by SpyWolf, November 2025</a><a href="https://spywolf.co/kyc-verification/KYC_Hero_0x00Fa69ED03d3337085A6A87B691E8a02d04Eb5f8.pdf">Team KYC by SpyWolf</a><a href="#verify">Contract addresses</a></div><p class="fine">Prices, history and pool sizes are real, from GeckoTerminal and DexScreener on ${M.at}. They don’t update in this preview. Not financial advice.</p></main></div>
  ${menu ? `<div class="more">${["dca", "limits", "approvals"].map(k => `<a href="#${k}">${ico(k)}${VIEWS[k]}</a>`).join("")}<a href="#top">${ico("back")}Main site</a></div>` : ""}
  <nav class="tabs" aria-label="Quick actions">${["overview", "swap", "stake", "portfolio"].map(k => `<a href="#${k}"${k === view ? ' aria-current="page"' : ""}>${ico(k)}${VIEWS[k]}</a>`).join("")}<button type="button" id="more" aria-expanded="${menu}"${["dca", "limits", "approvals"].includes(view) ? ' aria-current="page"' : ""}>${ico("more")}More</button></nav>`;
  paintSwap(); chartRO.disconnect(); if ($("lim")) chartRO.observe($("lim"));
  if (f && $(f)) { $(f).focus(); try { $(f).setSelectionRange(pos, pos); } catch {} }
};

/* ---- one transaction flow for everything: review, sign, wait, what's next ---- */
let timers = [];
const flow = ({ title, facts, done, doneTitle, doneSay, next }) => {
  const at = n => `<div class="prog" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i < n ? "on" : i === n ? "now" : ""}"></i>`).join("")}</div>`;
  const show = h => { box.innerHTML = h; }, later = (f, ms) => timers.push(setTimeout(f, ms));
  timers.forEach(clearTimeout); timers = [];
  show(`<h2 id="flow-title">${title}</h2><p class="dim">Practice run. Nothing is signed or sent.</p><dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><div class="go"><button class="act big" type="button" id="fl-go">Confirm</button><button class="act ghost" type="button" data-close>Cancel</button></div>`);
  if (!box.open) box.showModal();
  $("fl-go").onclick = () => {
    show(`<h2 id="flow-title">Check your wallet</h2>${at(1)}<p style="padding-top:12px">This is where your wallet asks you to sign. Read the amount and the contract address before you say yes.</p>`);
    later(() => { show(`<h2 id="flow-title">Sent. Waiting for the network</h2>${at(2)}<p style="padding-top:12px">${NET[st.chain].wait} You can close this and keep working.</p>`); later(() => { done(); render(); show(`<h2 id="flow-title">${doneTitle}</h2>${at(4)}<p style="padding-top:12px">${doneSay()}</p><div class="go">${next.map(([l, u], i) => `<a class="act${i ? " ghost" : ""}" href="${u}" data-close>${l}</a>`).join("")}</div>`); }, 1900); }, 1500);
  };
};
box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-close]")) box.close(); });
box.addEventListener("close", () => { if (!box.querySelector(".prog .now")) return; });

const goSwap = () => {
  const { from, to, chain } = st, a = num(st.amt), q = quote(from, to, a);
  flow({ title: "Review your swap", facts: [["You pay", `${qty(a)} ${from}`], ["You get, about", `${qty(q.out)} ${to}`], ["At least", `${qty(q.out * (1 - st.slip / 100))} ${to}`], ["Price impact", `<span style="color:${grade(q.impact)[0]}">${pct(q.impact * 100, 2)}</span>`]],
    done() { const b = st.bal[chain]; b[from] -= a; b[to] = (b[to] || 0) + q.out; st.log.unshift(`Swapped ${qty(a)} ${from} for ${to}`); st.amt = ""; },
    doneTitle: "Swap complete", doneSay: () => `You now hold ${qty(st.bal[chain][to])} ${to} on ${NET[chain].name}.`, next: [["Put it to work", "#stake"], ["See your portfolio", "#portfolio"]] });
};
const acts = {
  "sw-go": () => st.wallet ? goSwap() : demo(), "sw-turn": () => { [st.from, st.to] = [st.to, st.from]; st.amt = ""; render(); }, more: () => { menu = !menu; render(); },
  claim: () => { const v = st.due; flow({ title: "Claim your rewards", facts: [["You get", qty(v) + " DAI"], ["Worth", usd(v)]], done() { st.bal.pulse.DAI += v; st.due = 0; st.log.unshift(`Claimed ${qty(v)} DAI`); }, doneTitle: "Rewards claimed", doneSay: () => `${qty(v)} DAI is in your wallet.`, next: [["See your portfolio", "#portfolio"], ["Back to overview", "#overview"]] }); },
  "put-go": () => {
    if (!st.wallet) return demo();
    const p = M.pools.find(x => x.id === st.pool), a = num(st.put) || 100, y = yieldOf(p), A = a / 2 / px(p.a, p.chain), B = M.px[p.b] ? a / 2 / M.px[p.b] : 0, b = st.bal[p.chain];
    if (!B || A > (b[p.a] || 0) * 1.001 || B > (b[p.b] || 0) * 1.001) { $("pool-say").innerHTML = `<p class="say2" style="color:var(--warn)">The demo wallet can’t cover that.</p><p class="hint">Adding ${usd(a)} takes half in ${esc(p.a)} and half in ${esc(p.b)}. Try a smaller amount or another pool.</p>`; return; }
    flow({ title: "Add to the pool", facts: [[p.a, qty(A)], [p.b, qty(B)], ["Fees per year, about", usd(a * y)]], done() { b[p.a] -= A; b[p.b] -= B; st.lp[p.id] = (st.lp[p.id] || 0) + a; st.log.unshift(`Added ${usd(a)} to ${p.a} / ${p.b}`); st.put = ""; }, doneTitle: "You’re earning fees", doneSay: () => `You have ${usd(st.lp[p.id])} in ${p.a} / ${p.b}.`, next: [["See your positions", "#overview"], ["Add to another pool", "#stake"]] });
  },
  "dca-go": () => { if (!st.wallet) return demo(); const g = NET[st.chain].gas, a = num(st.dcaAmt), t = `${qty(a / st.dcaN)} ${g} into HERO, every ${st.dcaEvery}`; if (a) flow({ title: "Review your plan", facts: [["Each buy", `${qty(a / st.dcaN)} ${g}`], ["How often", "Every " + st.dcaEvery], ["Number of buys", st.dcaN], ["Total", `${qty(a)} ${g}`]], done() { st.log.unshift("Started a plan: " + t); }, doneTitle: "Plan started", doneSay: () => t + ". You can stop it any time.", next: [["Back to overview", "#overview"], ["Set a price limit", "#limits"]] }); },
  "lim-go": () => { if (!st.wallet) return demo(); const t = `${st.off < 0 ? "Buy" : "Sell"} HERO at ${usd(px("HERO") * (1 + st.off / 100) * 1e6)} per million`; flow({ title: "Review your order", facts: [["Order", st.off < 0 ? "Buy HERO" : "Sell HERO"], ["Your price", usd(px("HERO") * (1 + st.off / 100) * 1e6) + " per million"], ["From today", (st.off < 0 ? "−" : "+") + pct(st.off, 0)]], done() { st.log.unshift("Placed an order: " + t); }, doneTitle: "Order placed", doneSay: () => t + ". It waits until the market gets there or you cancel.", next: [["Back to overview", "#overview"], ["Place another", "#limits"]] }); }
};
const demo = () => { const c = st.chain; st = { ...fresh(), chain: c, wallet: !st.wallet }; if (c === "base") st.from = "ETH"; render(); };

root.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (menu && !e.target.closest("#more")) { menu = false; if (!b) return e.target.closest("a") ? undefined : render(); }
  if (!b) return; const d = b.dataset;
  if (acts[b.id]) return acts[b.id]();
  if ("demo" in d) return demo();
  if (d.net) { st.chain = d.net; st.from = NET[d.net].gas; st.to = "HERO"; st.amt = ""; st.put = ""; st.dcaAmt = d.net === "base" ? "0.03" : "8,000,000"; return render(); }
  if (d.part) { const v = (st.bal[st.chain][st.from] || 0) * d.part / 100; st.amt = v ? group(String(+v.toPrecision(v < 1 ? 4 : 10))) : ""; $("sw-amt").value = st.amt; return paintSwap(); }
  if (d.slip) { st.slip = +d.slip; return paintSwap(); }
  if (d.pool) { st.pool = d.pool; st.put = ""; return render(); }
  if (d.put) { st.put = d.put; $("put").value = d.put; $("pool-say").innerHTML = poolSay(); return; }
  if (d.sort) { st.sort = d.sort; return render(); }
  if (d.every) { st.dcaEvery = d.every; return render(); }
  if (d.copy) { try { await navigator.clipboard.writeText(d.copy); b.textContent = "Copied"; } catch { b.textContent = "Select it"; } setTimeout(() => b.textContent = "Copy", 1600); }
});
root.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "sw-amt" || t.id === "dca-amt") { const tail = t.value.length - t.selectionStart; t.value = group(t.value); const at = Math.max(0, t.value.length - tail); t.setSelectionRange(at, at); }
  if (t.id === "sw-amt") { st.amt = t.value; paintSwap(); }
  else if (t.id === "put") { st.put = t.value; $("pool-say").innerHTML = poolSay(); }
  else if (t.id === "dca-amt") { st.dcaAmt = t.value; render(true); }
  else if (t.id === "dca-n") { st.dcaN = +t.value; render(true); }
  else if (t.id === "off") { st.off = +t.value || -1; render(true); }
});
root.addEventListener("change", e => { const t = e.target; if (t.id === "sw-from" || t.id === "sw-to") { const k = t.id === "sw-from" ? "from" : "to", o = k === "from" ? "to" : "from"; if (st[o] === t.value) st[o] = st[k]; st[k] = t.value; if (k === "from") st.amt = ""; render(); } });

/* ---- which half of the site is showing ---- */
const route = first => {
  const k = location.hash.slice(1), app = k in VIEWS; menu = false;
  $("mc").hidden = !app; $("site").hidden = app;
  document.querySelector(".skip").href = app ? "#mc" : "#main";
  if (app) { view = k; render(); if (!first || k !== "overview") scrollTo({ top: 0, behavior: "instant" }); }
  else if (!first) { const t = k && $(k); if (t) t.scrollIntoView({ behavior: "instant" }); else scrollTo({ top: 0, behavior: "instant" }); }
};
addEventListener("hashchange", () => route(false));
window.heroApp = { save: () => st, load: s => { if (s?.bal) { st = { ...fresh(), ...s }; if (!$("mc").hidden) render(); } } };
route(true);
}
