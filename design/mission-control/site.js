{
const H = window.HERO, $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const paused = H.trading !== "live", HOME = "https://herobase.io";
const href = p => p.startsWith("http") ? p : HOME + p;
const scan = (chain, a, kind = "address") => (chain === "Base" ? "https://basescan.org/" : "https://scan.pulsechain.com/") + kind + "/" + a;
const fmt = n => n.toLocaleString("en-US"), short = n => (n / 1e6).toFixed(1) + "M";
const FULL = { g: "#c9942b", t: "#17716c", s: "#a3a9b4", z: "#7d441a", k: "#24272f" };

/* "g3 w1 k2" becomes a mirrored ribbon, the way real ribbons are woven */
const weave = s => {
  const half = s.split(" ").map(x => [FULL[x[0]], +x.slice(1)]), all = [...half, ...half.slice(0, -1).reverse()];
  const sum = all.reduce((t, x) => t + x[1], 0); let at = 0;
  return "linear-gradient(90deg," + all.map(([c, w]) => { const a = at; at += w; return `${c} ${a / sum * 100}% ${at / sum * 100}%`; }).join(",") + ")";
};
const copyBtn = (text, what) => {
  const b = el("button", { className: "copy", type: "button", textContent: "Copy", ariaLabel: "Copy " + what + " address" });
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Select it"; }
    setTimeout(() => b.textContent = "Copy", 1600);
  };
  return b;
};

/* notice */
if (paused) {
  $("status-line").textContent = H.notice.line;
  $("status-steps").append(...H.notice.steps.map(([t, l, u]) => el("li", {}, t + " ", l ? el("a", { href: u, textContent: l }) : null)));
} else $("status").remove();
$("acts").append(
  el("a", { className: "btn", href: "#overview", textContent: "Open Mission Control" }),
  el("a", { className: "link", href: "#bootcamp", textContent: "New here? Start Boot Camp" }));

/* menu */
$("burger").onclick = () => { const o = $("menu").classList.toggle("open"); $("burger").setAttribute("aria-expanded", o); $("burger").textContent = o ? "Close" : "Menu"; };
$("menu").onclick = e => { if (e.target.closest("a") && $("menu").classList.contains("open")) $("burger").click(); };

/* coin side */
const showToken = k => {
  const t = H.tokens[k];
  $("token").replaceChildren(el("h2", { textContent: t.name }), el("p", { textContent: t.say }),
    ...t.at.map(([c, a]) => el("div", { className: "addr" }, el("b", { textContent: c }), el("code", { textContent: a }), copyBtn(a, t.name + " " + c))));
  $("flip").textContent = k === "HERO" ? "Flip to VETS" : "Flip to HERO";
};
let side = "HERO";
showToken(side);
/* coin.js replaces this once 3D is running */
window.heroCoin = { onSide: k => { if (k !== side) { side = k; showToken(k); } }, flip: () => window.heroCoin.onSide(side === "HERO" ? "VETS" : "HERO") };
$("flip").onclick = () => window.heroCoin.flip();

/* ribbon and supply flow */
const S = H.supply, parts = S.parts;
$("ribbon").append(...parts.map(p => { const i = el("i"); i.style.cssText = `flex:${p.amount} 0 0;background:${p.color}`; return i; }));
$("snapshot").textContent = S.taken;
const tabs = parts.map((p, n) => {
  const b = el("button", { type: "button", role: "tab", id: "tab-" + p.key }, el("b", { textContent: short(p.amount) }), el("span", { textContent: p.label }));
  b.style.setProperty("--c", p.color); b.setAttribute("aria-controls", "ledger"); b.onclick = () => pick(n);
  b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const m = (n + d + parts.length) % parts.length; pick(m); tabs[m].focus(); } };
  return b;
});
$("buckets").append(...tabs);
const pick = n => {
  const p = parts[n], top = Math.max(...p.rows.map(r => r[1])), L = $("ledger");
  tabs.forEach((b, i) => { b.setAttribute("aria-selected", i === n); b.tabIndex = i === n ? 0 : -1; });
  L.style.setProperty("--c", p.color); L.setAttribute("aria-labelledby", "tab-" + p.key);
  L.replaceChildren(
    el("div", {}, el("h3", { textContent: fmt(p.amount) + " HERO" }), el("p", { textContent: p.say })),
    el("ul", {}, ...p.rows.map(([name, v, a]) => {
      const bar = el("i"); bar.style.width = v / top * 100 + "%";
      return el("li", {}, el("a", { href: scan("PulseChain", a), textContent: name, title: a }), bar, el("b", { textContent: fmt(v) }));
    })));
};
pick(0);

const svg = $("flow"), NS = "http://www.w3.org/2000/svg";
const draw = () => {
  const box = svg.getBoundingClientRect(), h = svg.clientHeight, small = innerWidth <= 820;
  const from = [...$("ribbon").children].map(i => i.getBoundingClientRect()), to = tabs.map(t => t.getBoundingClientRect());
  if (!box.width || !from[0].width) return;
  const straight = small ? 10 : h * .18, run = [];
  parts.forEach((p, n) => {
    const w = from[n].width, x0 = from[n].left - box.left + w / 2, x1 = to[n].left - box.left + Math.max(w, 6) / 2;
    const mid = small ? h * .5 : h * .66, end = h - (small ? 26 : 34);
    run.push([p.color, w, `M${x0} -2V${straight}C${x0} ${mid} ${x1} ${mid} ${x1} ${end}V${h + 1}`]);
  });
  svg.setAttribute("viewBox", `0 0 ${box.width} ${h}`);
  svg.innerHTML = `<defs><pattern id="weft" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#000" stroke-opacity=".2"/><path d="M0 1.5H4" stroke="#fff" stroke-opacity=".1"/></pattern></defs>` +
    run.map(([c, w, d]) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="${w}" transform="translate(5 7)"/>`).join("") +
    run.map(([c, w, d]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w + .6}"/><path d="${d}" fill="none" stroke="url(#weft)" stroke-width="${w}"/>`).join("");
};
const tail = () => { $("stage").style.setProperty("--tail", $("token").offsetHeight + 46 + "px"); draw(); };
const flowRO = new ResizeObserver(tail); flowRO.observe(svg); flowRO.observe($("ribbon")); flowRO.observe($("token"));

/* toolkit */
const brief = n => {
  const t = H.tools[n], locked = paused && t.sign, art = el("i"); art.style.background = weave(t.stripes);
  racks.forEach((b, i) => b.setAttribute("aria-pressed", i === n));
  $("brief").replaceChildren(...[art, el("h3", { textContent: t.name }), el("p", { className: "lede", textContent: t.say }),
    locked ? el("p", { className: "hold", textContent: "Locked with real money until the pause is lifted" }) : null,
    t.app ? el("a", { className: "btn", href: "#" + t.app, textContent: locked ? "Practice with a demo wallet" : "Open " + t.name })
      : locked ? null : el("a", { className: "btn", href: href(t.url || t.path), textContent: "Open " + t.name })].filter(Boolean));
};
const racks = H.tools.map((t, n) => {
  const art = el("i"); art.style.background = weave(t.stripes);
  const b = el("button", { type: "button", className: paused && t.sign ? "off" : "" }, art, el("span", { textContent: t.name }));
  b.onclick = () => { brief(n); if (innerWidth <= 820 && $("brief").getBoundingClientRect().top < 0) $("brief").scrollIntoView({ block: "center" }); };
  return b;
});
$("rack").append(...racks);
brief(0);

/* ranks */
const chev = y => `<path d="M50 ${y}L90 ${y + 25}V${y + 37}L50 ${y + 12}L10 ${y + 37}V${y + 25}Z"/>`;
const rifle = r => `<g transform="translate(50 82) rotate(${r})"><path d="M-36 -2H14L20 -4H36V5L22 3L14 2H4L2 7H-2L-3 2H-36Z"/></g>`;
const star = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .4 : r; return (x + q * Math.cos(a)).toFixed(1) + " " + (y + q * Math.sin(a)).toFixed(1); }).join("L")}Z"/>`;
const wing = `<path d="M46 46C36 34 24 28 4 26C6 32 9 35 13 37C10 37 9 37 7 37C10 43 14 46 19 47C17 48 16 48 14 48C18 54 24 57 31 57C30 58 28 59 27 59C32 64 40 65 47 62Z"/>`;
const badge = [
  "",
  chev(12) + chev(32) + rifle(-24) + `<g transform="matrix(-1 0 0 1 100 0)">${rifle(-24)}</g>`,
  chev(-2) + chev(16) + chev(34) + rifle(-24) + `<g transform="matrix(-1 0 0 1 100 0)">${rifle(-24)}</g>`,
  `<rect x="38" y="10" width="24" height="80" rx="2"/>`,
  wing + `<g transform="matrix(-1 0 0 1 100 0)">${wing}</g><path d="M50 22C44 22 41 26 42 31L36 32L43 36L44 60L50 72L56 60L57 34C58 26 55 22 50 22Z"/><path d="M44 68L36 84H64L56 68L50 78Z"/>`,
  star(13, 50, 12) + star(38, 50, 12) + star(62, 50, 12) + star(87, 50, 12)
];
const steps = H.ranks.map(([name, grade, need], n) => {
  const b = el("button", { type: "button" });
  if (badge[n]) b.innerHTML = `<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">${badge[n]}</svg>`; else b.append(el("em", { textContent: "Slick sleeve" }));
  b.append(el("b", { textContent: name }), el("span", { textContent: grade }), el("span", { textContent: fmt(need) + " HERO" }));
  b.style.setProperty("--h", 196 + n * 22 + "px");
  b.onclick = () => { $("held").value = fmt(need); rank(); };
  return b;
});
$("ladder").append(...steps.map(b => el("li", {}, b)));
const rank = () => {
  const v = Math.min(+$("held").value.replace(/\D/g, "") || 0, S.total);
  let n = -1; H.ranks.forEach((r, i) => { if (v >= r[2]) n = i; });
  steps.forEach((b, i) => b.setAttribute("aria-pressed", i === n));
  const next = H.ranks[n + 1];
  $("verdict").textContent = n < 0 ? `Not on the ladder yet. ${fmt(next[2] - v)} more HERO makes you a ${next[0]}.`
    : `You’re a ${H.ranks[n][0]}, ${H.ranks[n][1]}. ` + (next ? `${fmt(next[2] - v)} more HERO reaches ${next[0]}.` : "That’s the top. Carry on.");
};
$("held").oninput = () => { const f = $("held"), d = f.value.replace(/\D/g, "").slice(0, 9); f.value = d ? fmt(+d) : ""; rank(); };
rank();
/* keeps the typed number when the page is updated inside Claude; does nothing anywhere else */
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ held: $("held").value, app: window.heroApp?.save() })); hot?.ready?.(d => { if (d?.held) { $("held").value = d.held; rank(); } window.heroApp?.load(d?.app); });

/* boot camp, contracts, footer */
$("steps").append(...H.steps.map(([t, s, w]) => el("li", {}, el("h3", { textContent: t }), el("p", { textContent: s }), el("small", {}, el("b", { textContent: "Watch for: " }), w.charAt(0).toLowerCase() + w.slice(1)))));
$("contracts").append(...H.contracts.map(([n, c, a]) => el("li", {}, el("b", { textContent: n }), el("span", { textContent: c }), el("code", { textContent: a }),
  el("a", { className: "link", href: scan(c, a), textContent: "View", ariaLabel: `View ${n} on ${c}` }), copyBtn(a, n + " " + c))));
$("avoid").append(...H.avoid.map(([n, c, a]) => el("li", {}, el("b", { textContent: n }), ` on ${c}: `, el("code", { textContent: a }))));
$("foot").append(...Object.entries(H.footer).map(([h, ls]) => el("div", {}, el("h3", { textContent: h }), ...ls.map(([t, u]) => el("a", { href: href(u), textContent: t })))));

/* gold dust around the coin */
const dust = $("sparks"), g2 = dust.getContext("2d");
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const bits = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.7, v: .012 + Math.random() * .03, p: Math.random() * 7 }));
  let on = false, last = 0;
  const fly = t => {
    if (!on) return;
    const w = dust.width, h = dust.height, k = w / dust.clientWidth, dt = Math.min(.05, (t - last) / 1000); last = t; g2.clearRect(0, 0, w, h); g2.fillStyle = "#f5c842";
    for (const b of bits) { b.y -= b.v * dt; if (b.y < -.02) { b.y = 1.02; b.x = Math.random(); } g2.globalAlpha = (.25 + .55 * Math.abs(Math.sin(t / 900 + b.p))) * Math.min(1, b.x * 1.7); g2.beginPath(); g2.arc((b.x + Math.sin(t / 4000 + b.p) * .012) * w, b.y * h, b.r * k, 0, 7); g2.fill(); }
    requestAnimationFrame(fly);
  };
  const fit = new ResizeObserver(() => { const k = Math.min(devicePixelRatio || 1, 1.5); dust.width = dust.clientWidth * k; dust.height = dust.clientHeight * k; }); fit.observe(dust);
  const near = new IntersectionObserver(e => { const go = e[0].isIntersecting; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(fly); } on = go; }); near.observe(dust);
}
}
