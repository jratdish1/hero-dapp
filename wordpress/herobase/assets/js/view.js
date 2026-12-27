/**
 * Page behaviour: menu, copy buttons, coin, supply tabs, tool ribbons, rank finder and list search.
 * No libraries. Every page works without it: this only adds the interactive parts.
 */
(() => {
  document.documentElement.classList.add("js");
  const $ = (sel, el = document) => el.querySelector(sel);
  const all = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const whole = (n) => n.toLocaleString("en-US");
  const narrow = () => innerWidth <= 820;
  // Both come from this script's own tag, never from the page: anyone who can write a post can write page markup.
  const coinCode = document.currentScript?.dataset.coin;
  const heroAddresses = new Set(document.currentScript?.dataset.addresses?.split(" "));

  /* Menu button on small screens */
  all(".hero-bar").forEach((bar) => {
    const menu = $("nav.hero-menu", bar);
    if (!menu) return;
    menu.id ||= "hero-menu";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hero-burger";
    b.textContent = "Menu";
    b.setAttribute("aria-controls", menu.id);
    b.setAttribute("aria-expanded", "false");
    const set = (open) => {
      bar.classList.toggle("open", open);
      b.textContent = open ? "Close" : "Menu";
      b.setAttribute("aria-expanded", String(open));
    };
    b.addEventListener("click", () => set(!bar.classList.contains("open")));
    bar.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && bar.classList.contains("open")) {
        set(false);
        b.focus();
      }
    });
    bar.append(b);
  });

  /* Copy buttons */
  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-copy]");
    // A post could hold a button that looks like ours and copies a lookalike address.
    if (!b || !heroAddresses.has(b.dataset.copy)) return;
    const label = (b.dataset.label ||= b.getAttribute("aria-label").replace(/^Copy /, ""));
    let said = "Copied";
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
    } catch {
      said = "Select it";
    }
    b.textContent = said;
    b.setAttribute("aria-label", `${said} ${label}`);
    setTimeout(() => {
      b.textContent = "Copy";
      b.setAttribute("aria-label", `Copy ${label}`);
    }, 1600);
  });

  /* Gold dust. Stops off screen, and never starts for people who asked for less motion. */
  const dust = (c) => {
    const g = c.getContext("2d");
    if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bits = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.7, v: 0.012 + Math.random() * 0.03, p: Math.random() * 7 }));
    let on = false;
    let last = 0;
    const fly = (t) => {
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
    new ResizeObserver(() => {
      const k = Math.min(devicePixelRatio || 1, 1.5);
      c.width = c.clientWidth * k;
      c.height = c.clientHeight * k;
    }).observe(c);
    new IntersectionObserver((e) => {
      const go = e[0].isIntersecting;
      if (go && !on) {
        last = performance.now();
        requestAnimationFrame(fly);
      }
      on = go;
    }).observe(c);
  };

  /* Challenge coin. The still picture is already up. 3D replaces it when ready, and stays away without WebGL. */
  all(".hb .hero").forEach((hero) => {
    const spark = $(".sparks", hero);
    if (spark) dust(spark);
    const sides = all(".token", hero);
    const flip = $(".flip", hero);
    const box = $(".coin", hero);
    let side = "HERO";
    let coin = null;
    const show = (s) => {
      side = s;
      sides.forEach((t) => (t.hidden = t.dataset.side !== s));
      flip.textContent = side === "HERO" ? "Flip to VETS" : "Flip to HERO";
    };
    flip.hidden = false;
    flip.addEventListener("click", () => (coin ? coin.flip() : show(side === "HERO" ? "VETS" : "HERO")));
    if (!coinCode) return;
    import(coinCode)
      .then((m) => m.mountCoin(box, show, box.dataset.face))
      .then((h) => (coin = h))
      .catch(() => {});
  });

  /* Supply: tabs, and the ribbon that runs from the first screen into them */
  const NS = "http://www.w3.org/2000/svg";
  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.append(n);
    return n;
  };
  all(".hb .supply").forEach((box, nth) => {
    const tabs = all('[role="tab"]', box);
    const panels = all('[role="tabpanel"]', box);
    const pick = (n, focus) => {
      tabs.forEach((t, i) => {
        t.setAttribute("aria-selected", String(i === n));
        t.tabIndex = i === n ? 0 : -1;
        panels[i].hidden = i !== n;
      });
      if (focus) tabs[n].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(i));
      t.addEventListener("keydown", (e) => {
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (step) pick((i + step + tabs.length) % tabs.length, true);
      });
    });

    const svg = $(".flow", box);
    const before = box.closest(".hb").previousElementSibling;
    const hero = before?.matches(".hb") ? $(".hero", before) : null;
    const from = hero ? $(".ribbon", hero) : $(".strip", box);
    const token = hero && $(".tokens", hero);
    const draw = () => {
      if (token) $(".stage", hero).style.setProperty("--tail", `${token.offsetHeight + 46}px`);
      const r = svg.getBoundingClientRect();
      const src = Array.from(from.children, (i) => i.getBoundingClientRect());
      if (!r.width || !src[0]?.width) return;
      const h = svg.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${r.width} ${h}`);
      svg.replaceChildren();
      const weft = `weft-${nth}`;
      const pat = el("pattern", { id: weft, width: 4, height: 4, patternUnits: "userSpaceOnUse" }, el("defs", {}, svg));
      el("path", { d: "M0 .5H4", stroke: "#000", "stroke-opacity": 0.2 }, pat);
      el("path", { d: "M0 1.5H4", stroke: "#fff", "stroke-opacity": 0.1 }, pat);
      const g = el("g", { fill: "none" }, svg);
      const stripes = src.map((s, n) => {
        const x0 = s.left - r.left + s.width / 2;
        const x1 = tabs[n].getBoundingClientRect().left - r.left + Math.max(s.width, 6) / 2;
        const mid = h * (narrow() ? 0.5 : 0.66);
        return { w: s.width, color: from.children[n].style.backgroundColor, d: `M${x0} -2V${narrow() ? 10 : h * 0.18}C${x0} ${mid} ${x1} ${mid} ${x1} ${h - (narrow() ? 26 : 34)}V${h + 1}` };
      });
      for (const s of stripes) el("path", { d: s.d, stroke: "#000", "stroke-opacity": 0.5, "stroke-width": s.w, transform: "translate(5 7)" }, g);
      for (const s of stripes) {
        el("path", { d: s.d, stroke: s.color, "stroke-width": s.w + 0.6 }, g);
        el("path", { d: s.d, stroke: `url(#${weft})`, "stroke-width": s.w }, g);
      }
    };
    const ro = new ResizeObserver(draw);
    [svg, from, token].forEach((n) => n && ro.observe(n));
  });

  /* Tool ribbons */
  all(".hb .toolkit").forEach((box) => {
    const briefs = all(".brief", box);
    const rack = all(".rack button", box);
    rack.forEach((b, i) =>
      b.addEventListener("click", () => {
        briefs.forEach((x, n) => (x.hidden = n !== i));
        rack.forEach((x, n) => x.setAttribute("aria-pressed", String(n === i)));
        if (narrow() && briefs[i].getBoundingClientRect().top < 0) briefs[i].scrollIntoView({ block: "center" });
      }),
    );
  });

  /* Rank finder */
  all(".hb .ranks").forEach((box) => {
    const input = $("input", box);
    const out = $("output", box);
    const steps = all(".ladder button", box).map((b) => ({ b, need: Number(b.dataset.need), name: b.dataset.name, grade: b.dataset.grade }));
    const say = () => {
      const digits = input.value.replace(/\D/g, "").slice(0, 9);
      input.value = digits ? whole(Number(digits)) : "";
      const held = Math.min(Number(digits) || 0, 1e8);
      const at = steps.findLastIndex((s) => held >= s.need);
      const next = steps[at + 1];
      steps.forEach((s, i) => s.b.setAttribute("aria-pressed", String(i === at)));
      out.textContent =
        (at >= 0 ? `You’re a ${steps[at].name}, ${steps[at].grade}. ` : "Not on the ladder yet. ") +
        (next ? `${whole(next.need - held)} more HERO ${at >= 0 ? `reaches ${next.name}` : `makes you a ${next.name}`}.` : "That’s the top. Carry on.");
    };
    input.addEventListener("input", say);
    steps.forEach((s) =>
      s.b.addEventListener("click", () => {
        input.value = whole(s.need);
        say();
      }),
    );
    say();
  });

  /* Searchable list */
  all(".filterable").forEach((box) => {
    const find = $(".find", box);
    const input = $("input", find);
    const said = $("[role=status]", find);
    const items = all("li", box);
    find.hidden = false;
    input.addEventListener("input", () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      items.forEach((li) => {
        const head = li.closest("ul, ol").previousElementSibling;
        const text = `${li.textContent} ${head?.matches("h2, h3") ? head.textContent : ""}`.toLowerCase();
        li.hidden = !words.every((w) => text.includes(w));
        n += li.hidden ? 0 : 1;
      });
      all("ul, ol", box).forEach((list) => {
        list.hidden = !list.querySelector("li:not([hidden])");
        const head = list.previousElementSibling;
        if (head?.matches("h2, h3")) head.hidden = list.hidden;
      });
      said.textContent = !words.length ? "" : n ? `${n} found` : "No match. Try a shorter word.";
    });
  });
})();
