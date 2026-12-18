/* Tiny step-through animation engine for the study guides.
   Each page calls Explainer.run(config). No dependencies, works from file://. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const W = 1000, H = 560;
  const PALETTE = { blue: "#3b82f6", green: "#10b981", orange: "#f59e0b", red: "#ef4444",
    purple: "#8b5cf6", teal: "#14b8a6", gray: "#64748b", pink: "#ec4899" };
  const col = c => PALETTE[c] || c || PALETTE.blue;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function run(cfg) {
    document.title = cfg.title;
    const root = document.getElementById("app");
    root.innerHTML = `
      <header><h1></h1><p class="sub"></p><a class="back" href="index.html">← all animations</a></header>
      <div class="stage"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"></svg></div>
      <div class="row"><div class="caption"><div class="stepno"></div><h2></h2><p class="text"></p></div><aside class="stepterms"><h3>Terms in this step</h3><dl></dl></aside></div>
      <nav><button data-a="prev">◀ Prev</button><button data-a="play">▶ Play</button>
        <button data-a="next">Next ▶</button><div class="dots"></div></nav>
      <details class="terms"><summary>All key terms for this paper</summary><dl></dl>
        <p class="more">Full list with shared terms: <a href="../TECHNICAL-TERMS.md">TECHNICAL-TERMS.md</a></p></details>
      <footer>Keys: ← → step, space play/pause. Each step adds to the picture; glowing parts are what the step is about.</footer>`;
    root.querySelector("h1").textContent = cfg.title;
    root.querySelector(".sub").textContent = cfg.subtitle || "";
    const dl = root.querySelector(".terms dl");
    const md = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
    const termKeys = cfg.terms || [];
    termKeys.forEach(k => ((window.TERMS || {})[k] || []).forEach(([t, d]) => {
      const dt = document.createElement("dt"); dt.textContent = t;
      const dd = document.createElement("dd"); dd.innerHTML = md(d);
      dl.append(dt, dd);
    }));
    if (!termKeys.length || !dl.children.length) root.querySelector(".terms").remove();
    const svg = root.querySelector("svg");
    const defs = el("defs", {}, svg);
    const mk = el("marker", { id: "arr", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", fill: "#94a3b8" }, mk);
    const f = el("filter", { id: "glow", x: "-30%", y: "-30%", width: "160%", height: "160%" }, defs);
    el("feGaussianBlur", { stdDeviation: 5, result: "b" }, f);
    const m = el("feMerge", {}, f); el("feMergeNode", { in: "b" }, m); el("feMergeNode", { in: "SourceGraphic" }, m);

    const items = {};      // id -> svg group
    const paths = {};      // edge id -> path element
    const nodeById = {};
    (cfg.nodes || []).forEach(n => nodeById[n.id] = n);
    const layerE = el("g", {}, svg), layerN = el("g", {}, svg), layerX = el("g", {}, svg), layerF = el("g", {}, svg);

    function anchor(n, toward) {
      const cx = n.x + (n.w || 150) / 2, cy = n.y + (n.h || 60) / 2;
      const dx = toward.x - cx, dy = toward.y - cy;
      const hw = (n.w || 150) / 2, hh = (n.h || 60) / 2;
      const s = Math.min(Math.abs(dx) > 0.01 ? hw / Math.abs(dx) : 1e9, Math.abs(dy) > 0.01 ? hh / Math.abs(dy) : 1e9);
      return { x: cx + dx * s, y: cy + dy * s };
    }
    const center = n => ({ x: n.x + (n.w || 150) / 2, y: n.y + (n.h || 60) / 2 });

    (cfg.edges || []).forEach(e => {
      const a = nodeById[e.from], b = nodeById[e.to];
      const p1 = anchor(a, center(b)), p2 = anchor(b, center(a));
      const g = el("g", { class: "item edge" }, layerE);
      let d;
      if (e.curve) {
        const mx = (p1.x + p2.x) / 2 - (p2.y - p1.y) * e.curve, my = (p1.y + p2.y) / 2 + (p2.x - p1.x) * e.curve;
        d = `M${p1.x},${p1.y} Q${mx},${my} ${p2.x},${p2.y}`;
      } else d = `M${p1.x},${p1.y} L${p2.x},${p2.y}`;
      const p = el("path", { d, stroke: e.color ? col(e.color) : "#94a3b8", "stroke-width": e.width || 2.5, fill: "none",
        "marker-end": e.both === "none" ? "" : "url(#arr)", "stroke-dasharray": e.dash ? "6 5" : "" }, g);
      if (e.label) {
        const L = p.getTotalLength ? null : null;
        const t = el("text", { class: "elabel", "text-anchor": "middle" }, g);
        t.textContent = e.label;
        requestAnimationFrame(() => { const pt = p.getPointAtLength(p.getTotalLength() / 2); t.setAttribute("x", pt.x); t.setAttribute("y", pt.y - 7); });
      }
      items[e.id] = g; paths[e.id] = p;
    });

    (cfg.nodes || []).forEach(n => {
      const w = n.w || 150, h = n.h || 60;
      const g = el("g", { class: "item node" }, layerN);
      const c = col(n.color);
      if (n.shape === "circle") el("ellipse", { cx: n.x + w / 2, cy: n.y + h / 2, rx: w / 2, ry: h / 2, fill: c + "22", stroke: c, "stroke-width": 2.5 }, g);
      else el("rect", { x: n.x, y: n.y, width: w, height: h, rx: 10, fill: c + "22", stroke: c, "stroke-width": 2.5 }, g);
      const lines = String(n.label).split("\n");
      const subs = n.sub ? String(n.sub).split("\n") : [];
      const total = lines.length + subs.length * 0.85;
      let y = n.y + h / 2 - (total - 1) * 9 + 5;
      lines.forEach(s => { const t = el("text", { x: n.x + w / 2, y, class: "nlabel", "text-anchor": "middle" }, g); t.textContent = s; y += 18; });
      subs.forEach(s => { const t = el("text", { x: n.x + w / 2, y: y - 2, class: "nsub", "text-anchor": "middle" }, g); t.textContent = s; y += 15; });
      items[n.id] = g;
    });

    (cfg.texts || []).forEach(t => {
      const g = el("g", { class: "item" }, layerX);
      const e = el("text", { x: t.x, y: t.y, class: "free " + (t.cls || ""), "text-anchor": t.anchor || "start", fill: t.color ? col(t.color) : "" }, g);
      e.textContent = t.text; items[t.id] = g;
    });

    (cfg.charts || []).forEach(ch => {
      const g = el("g", { class: "item chart" }, layerX);
      const x0 = ch.x, y0 = ch.y, w = ch.w || 380, rowH = ch.rowH || 30;
      el("rect", { x: x0 - 12, y: y0 - 34, width: w + 24, height: ch.items.length * rowH + 48, rx: 10, fill: "#0f172a", stroke: "#334155" }, g);
      const tt = el("text", { x: x0, y: y0 - 12, class: "ctitle" }, g); tt.textContent = ch.title;
      const max = ch.max || Math.max(...ch.items.map(i => i[1]));
      const lw = ch.labelW || 130, bw = w - lw - 60;
      ch.items.forEach((it, i) => {
        const y = y0 + i * rowH;
        const l = el("text", { x: x0, y: y + 18, class: "clabel" }, g); l.textContent = it[0];
        const r = el("rect", { x: x0 + lw, y: y + 4, width: 0, height: rowH - 10, rx: 4, fill: col(it[2] || "gray"), class: "bar" }, g);
        r.dataset.w = Math.max(2, bw * it[1] / max);
        const v = el("text", { x: x0 + lw + Math.max(2, bw * it[1] / max) + 6, y: y + 18, class: "cval" }, g);
        v.textContent = it[3] != null ? it[3] : it[1];
      });
      items[ch.id] = g;
    });

    Object.values(items).forEach(g => g.style.opacity = 0);

    const steps = cfg.steps;
    const dots = root.querySelector(".dots");
    steps.forEach((s, i) => { const b = document.createElement("button"); b.className = "dot"; b.title = s.title; b.onclick = () => go(i); dots.appendChild(b); });
    let cur = -1, timer = null, flowTimers = [];

    function clearFlows() { flowTimers.forEach(cancelAnimationFrame); flowTimers = []; layerF.innerHTML = ""; }
    function flow(edgeId, color, speed) {
      const p = paths[edgeId]; if (!p) return;
      const len = p.getTotalLength();
      const dotsN = 3;
      const circles = [...Array(dotsN)].map(() => el("circle", { r: 6, fill: col(color || "orange"), filter: "url(#glow)" }, layerF));
      const t0 = performance.now();
      const dur = (speed || 1.6) * 1000;
      function tick(t) {
        circles.forEach((c, k) => {
          const ph = (((t - t0) / dur) + k / dotsN) % 1;
          const pt = p.getPointAtLength(ph * len);
          c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y);
        });
        flowTimers.push(requestAnimationFrame(tick));
      }
      flowTimers.push(requestAnimationFrame(tick));
    }

    function go(i) {
      if (i < 0 || i >= steps.length) return;
      cur = i; clearFlows();
      const visible = new Set();
      for (let k = 0; k <= i; k++) {
        if (steps[k].reset) visible.clear();
        (steps[k].show || []).forEach(id => visible.add(id));
        (steps[k].hide || []).forEach(id => visible.delete(id));
      }
      const hl = new Set(steps[i].hl || []);
      for (const id in items) {
        const g = items[id];
        const on = visible.has(id);
        g.style.opacity = on ? (hl.size && !hl.has(id) ? 0.35 : 1) : 0;
        g.style.filter = hl.has(id) ? "url(#glow)" : "";
        g.querySelectorAll && g.querySelectorAll(".bar").forEach(b => b.setAttribute("width", on ? b.dataset.w : 0));
      }
      (steps[i].flow || []).forEach(fl => Array.isArray(fl) ? flow(fl[0], fl[1], fl[2]) : flow(fl));
      root.querySelector(".stepno").textContent = `Step ${i + 1} of ${steps.length}`;
      root.querySelector(".caption h2").textContent = steps[i].title;
      root.querySelector(".caption .text").innerHTML = steps[i].text;
      const sdl = root.querySelector(".stepterms dl"); sdl.innerHTML = "";
      const pool = [...termKeys, "shared", ...Object.keys(window.TERMS || {})].flatMap(k => (window.TERMS || {})[k] || []);
      (steps[i].terms || []).forEach(q => {
        const hit = pool.find(([t]) => t.toLowerCase().startsWith(q.toLowerCase()));
        if (!hit) return;
        const dt = document.createElement("dt"); dt.textContent = hit[0];
        const dd = document.createElement("dd"); dd.innerHTML = md(hit[1]);
        sdl.append(dt, dd);
      });
      root.querySelector(".stepterms").style.display = sdl.children.length ? "" : "none";
      root.querySelector(".row .caption").style.gridColumn = sdl.children.length ? "" : "1 / -1";
      dots.querySelectorAll(".dot").forEach((d, k) => d.classList.toggle("on", k === i));
    }
    function play() {
      if (timer) { clearInterval(timer); timer = null; root.querySelector('[data-a="play"]').textContent = "▶ Play"; return; }
      root.querySelector('[data-a="play"]').textContent = "❚❚ Pause";
      if (cur >= steps.length - 1) go(0);
      timer = setInterval(() => { if (cur >= steps.length - 1) play(); else go(cur + 1); }, cfg.interval || 6000);
    }
    root.querySelector("nav").addEventListener("click", e => {
      const a = e.target.dataset.a;
      if (a === "prev") go(cur - 1); else if (a === "next") go(cur + 1); else if (a === "play") play();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") go(cur + 1); else if (e.key === "ArrowLeft") go(cur - 1);
      else if (e.key === " ") { e.preventDefault(); play(); }
    });
    const h = /s=(\d+)/.exec(location.hash || "");
    go(h ? Math.min(steps.length - 1, +h[1] - 1) : 0);
  }
  window.Explainer = { run };
})();
