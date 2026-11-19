// Ported from designbookmark.com/motion. Spring constants are kept from the originals; demo autoplay and global ids are removed.
window.MX = (() => {
  const { S, tune, step, clamp, after, register } = Motion;

  // Original: #db-tab-pill
  function tabPill(root, onChange) {
    const pill = root.querySelector(".mx-pill"), tabs = [...root.querySelectorAll('[role="tab"]')];
    const A = S(0), B = S(0);
    let cur = -1, snap = true;
    function pick(i) {
      const dir = i > cur ? 1 : -1;
      cur = i;
      tabs.forEach((t, k) => t.setAttribute("aria-selected", String(k === i)));
      refresh();
      if (dir > 0) { tune(B, 620, 40); tune(A, 170, 19); } else { tune(A, 620, 40); tune(B, 170, 19); }
      onChange?.(i);
    }
    function refresh() {
      const el = tabs[cur];
      if (!el || !el.offsetWidth) return;
      A.t = el.offsetLeft; B.t = el.offsetLeft + el.offsetWidth;
      if (snap) { A.x = A.t; B.x = B.t; snap = false; }
    }
    tabs.forEach((t, i) => t.addEventListener("click", () => pick(i)));
    pick(Math.max(0, tabs.findIndex(t => t.getAttribute("aria-selected") === "true")));
    register({
      frame(dt) { step(A, dt); step(B, dt); },
      render() { pill.style.transform = `translateX(${A.x.toFixed(2)}px)`; pill.style.width = Math.max(0, B.x - A.x).toFixed(2) + "px"; },
    });
    return { pick, refresh: () => { snap = true; refresh(); } };
  }

  // Original: #db-segmented-control
  function segmented(root, onChange) {
    const hl = root.querySelector(".mx-hl"), btns = [...root.querySelectorAll("button")];
    const X = S(0, 300, 20);
    let cur = 0, snap = true;
    function pick(i) {
      cur = i;
      btns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
      onChange?.(btns[i].dataset.v, i);
    }
    btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
    pick(0);
    register({
      frame(dt) {
        const b = btns[cur];
        if (!b.offsetWidth) { snap = true; return; }
        X.t = b.offsetLeft;
        if (snap) { X.x = X.t; X.v = 0; snap = false; }
        step(X, dt);
      },
      render() {
        const sp = clamp(Math.abs(X.v) / 1400, 0, .22);
        hl.style.width = btns[cur].offsetWidth + "px";
        hl.style.transform = `translateX(${X.x.toFixed(2)}px) scale(${(1 + sp).toFixed(4)},${(1 - sp * .5).toFixed(4)})`;
      },
    });
    return { pick };
  }

  // Original: #db-sidebar-collapse
  function sidebarCollapse(root, { open = false, wide = 220, narrow = 68 } = {}) {
    const toggle = root.querySelector(".mx-col"), hl = root.querySelector(".mx-hl");
    const items = [...root.querySelectorAll(".mx-it")];
    const labels = [...root.querySelectorAll(".mx-lb")].map(el => ({ el, s: S(open ? 1 : 0, 300, 26) }));
    const W = S(open ? wide : narrow, 260, 24), R = S(open ? 0 : 1, 300, 22), Y = S(0, 380, 28);
    let isOpen = open, cur = 0, snap = true;
    function setOpen(o) {
      isOpen = o;
      root.classList.toggle("is-open", o);
      toggle.setAttribute("aria-expanded", String(o));
      toggle.setAttribute("aria-label", o ? "사이드바 접기" : "사이드바 펼치기");
      W.t = o ? wide : narrow; R.t = o ? 0 : 1;
      labels.forEach((l, i) => o ? after(.06 + i * .03, () => { if (isOpen) l.s.t = 1; }) : (l.s.t = 0));
    }
    function pick(i) {
      cur = i;
      items.forEach((b, k) => b.toggleAttribute("aria-current", k === i));
    }
    toggle.addEventListener("click", () => setOpen(!isOpen));
    items.forEach((b, i) => b.addEventListener("click", () => pick(i)));
    pick(0); setOpen(open);
    register({
      frame(dt) {
        const el = items[cur];
        if (el.offsetHeight) { Y.t = el.offsetTop; if (snap) { Y.x = Y.t; snap = false; } }
        [W, R, Y].forEach(s => step(s, dt)); labels.forEach(l => step(l.s, dt));
      },
      render() {
        root.style.width = W.x.toFixed(2) + "px";
        toggle.firstElementChild.style.transform = `rotate(${(180 * R.x).toFixed(2)}deg)`;
        labels.forEach(l => {
          const o = clamp(l.s.x, 0, 1);
          l.el.style.opacity = o.toFixed(3);
          l.el.style.transform = `translateX(${((1 - o) * -10).toFixed(2)}px)`;
        });
        hl.style.height = items[cur].offsetHeight + "px";
        hl.style.transform = `translateY(${Y.x.toFixed(2)}px)`;
      },
    });
    return { setOpen, pick };
  }

  // Original: #db-command-palette
  function commandPalette(root, commands, { closedW = 220, openW = 460, onRun } = {}) {
    const trig = root.querySelector(".mx-trig"), box = root.querySelector(".mx-box"), q = root.querySelector("input");
    const res = root.querySelector(".mx-res"), hl = root.querySelector(".mx-hl");
    const ROW = 40, closedH = 36;
    const rows = commands.map(c => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.innerHTML = `<span class="mx-ic">${c.icon || ""}</span><span class="mx-name"></span><kbd></kbd>`;
      li.querySelector(".mx-name").textContent = c.name;
      li.querySelector("kbd").textContent = c.kind;
      res.appendChild(li);
      return { li, c, y: S(0, 300, 26), o: S(1, 300, 28), shown: true };
    });
    const W = S(closedW, 300, 26), H = S(closedH, 240, 24), O = S(0, 300, 28), HY = S(0, 420, 30);
    let open = false, sel = 0;
    const vis = () => rows.filter(r => r.shown);
    function layout() {
      const v = q.value.trim().toLowerCase();
      let k = 0;
      rows.forEach(r => { r.shown = !v || r.c.name.toLowerCase().includes(v) || r.c.kind.toLowerCase().includes(v); if (r.shown) r.y.t = k++ * ROW; r.o.t = r.shown ? 1 : 0; });
      sel = Math.min(sel, Math.max(0, k - 1));
      mark();
      if (open) H.t = 52 + Math.max(1, k) * ROW + 8;
    }
    function mark() { const v = vis(); rows.forEach(r => r.li.setAttribute("aria-selected", String(v[sel] === r))); HY.t = sel * ROW; }
    function setOpen(o) {
      open = o;
      root.classList.toggle("is-open", o);
      trig.setAttribute("aria-expanded", String(o));
      W.t = o ? Math.min(openW, innerWidth - 32) : closedW; O.t = o ? 1 : 0;
      if (o) { layout(); setTimeout(() => q.focus(), 60); } else { H.t = closedH; q.value = ""; sel = 0; layout(); H.t = closedH; }
    }
    function run() { const r = vis()[sel]; setOpen(false); if (r) onRun?.(r.c); }
    trig.addEventListener("click", () => setOpen(true));
    q.addEventListener("input", () => { sel = 0; layout(); });
    q.addEventListener("keydown", e => {
      const n = vis().length;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % Math.max(n, 1); mark(); }
      if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + n) % Math.max(n, 1); mark(); }
      if (e.key === "Enter") run();
      if (e.key === "Escape") { setOpen(false); trig.focus(); }
    });
    rows.forEach(r => {
      r.li.addEventListener("pointerenter", () => { sel = vis().indexOf(r); mark(); });
      r.li.addEventListener("click", run);
    });
    document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); } });
    document.addEventListener("pointerdown", e => { if (open && !root.contains(e.target)) setOpen(false); });
    layout(); rows.forEach(r => { r.y.x = r.y.t; });
    register({
      frame(dt) { [W, H, O, HY].forEach(s => step(s, dt)); rows.forEach(r => { step(r.y, dt); step(r.o, dt); }); },
      render() {
        const o = clamp(O.x, 0, 1);
        root.style.width = W.x.toFixed(2) + "px";
        root.style.height = H.x.toFixed(2) + "px";
        trig.style.opacity = clamp(1 - o * 2.5, 0, 1).toFixed(3);
        box.style.opacity = clamp(o * 2 - .6, 0, 1).toFixed(3);
        rows.forEach(r => {
          const v = clamp(r.o.x, 0, 1);
          r.li.style.opacity = v.toFixed(3);
          r.li.style.transform = `translateY(${(r.y.x + (1 - v) * 10).toFixed(2)}px) scale(${(.96 + .04 * v).toFixed(4)})`;
        });
        hl.style.opacity = vis().length ? 1 : 0;
        hl.style.transform = `translateY(${HY.x.toFixed(2)}px)`;
      },
    });
    return { setOpen };
  }

  // Original: #db-checkbox-list
  function checkboxList(root, counter) {
    const total = root.querySelectorAll(".mx-cb").length;
    if (counter) for (let i = 0; i <= total; i++) { const s = document.createElement("span"); s.textContent = i; counter.appendChild(s); }
    const rows = [...root.querySelectorAll(".mx-task")].map(li => {
      const cb = li.querySelector(".mx-cb"), path = cb.querySelector("path"), strike = li.querySelector(".mx-strike");
      path.style.strokeDasharray = 18;
      const on = cb.getAttribute("aria-checked") === "true";
      return { li, cb, path, strike, on, f: S(+on, 300, 24), p: S(1, 520, 13), c: S(+on, 160, 20), k: S(+on, 140, 22) };
    });
    const CNT = S(rows.filter(r => r.on).length, 260, 22);
    function toggle(r) {
      r.on = !r.on;
      r.cb.setAttribute("aria-checked", String(r.on)); r.li.classList.toggle("is-done", r.on);
      r.f.t = r.on ? 1 : 0; r.p.x = r.on ? .7 : .85; r.p.v = 5;
      if (r.on) { after(.08, () => { if (r.on) r.c.t = 1; }); after(.16, () => { if (r.on) r.k.t = 1; }); }
      else { r.c.t = 0; r.k.t = 0; }
      CNT.t = rows.filter(x => x.on).length;
    }
    rows.forEach(r => { r.li.classList.toggle("is-done", r.on); r.cb.addEventListener("click", e => { e.stopPropagation(); toggle(r); }); });
    register({
      frame(dt) { step(CNT, dt); rows.forEach(r => { step(r.f, dt); step(r.p, dt); step(r.c, dt); step(r.k, dt); }); },
      render() {
        if (counter) [...counter.children].forEach(s => { s.style.transform = `translateY(${(-16 * CNT.x).toFixed(2)}px)`; });
        rows.forEach(r => {
          const f = clamp(r.f.x, 0, 1);
          r.cb.style.background = f > .01 ? `color-mix(in srgb, var(--st-accepted) ${(f * 100).toFixed(1)}%, var(--mx-box))` : "";
          r.cb.style.transform = `scale(${r.p.x.toFixed(4)})`;
          r.path.style.strokeDashoffset = (18 * (1 - clamp(r.c.x, 0, 1))).toFixed(2);
          r.strike.style.width = (clamp(r.k.x, 0, 1) * 100).toFixed(2) + "%";
        });
      },
    });
  }

  // Original: #db-stat-card
  function statCard(root, ranges, fmt) {
    const chart = root.querySelector(".mx-chart"), line = root.querySelector(".mx-line"), fill = root.querySelector(".mx-fill");
    const dot = root.querySelector(".mx-dot"), big = root.querySelector(".mx-big"), delta = root.querySelector(".mx-delta"), pill = root.querySelector(".mx-pill");
    const btns = [...root.querySelectorAll(".mx-range button")];
    const pts = ranges[0].pts.map(() => S(0, 200, 17));
    const val = S(0, 160, 22), dv = S(0, 160, 22), px = S(0, 380, 30), pw = S(0, 380, 30);
    let r = -1;
    function pick(i) {
      r = i;
      btns.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
      val.t = ranges[i].v; dv.t = ranges[i].d;
      pts.forEach((p, k) => after(k * .03, () => { if (r === i) p.t = ranges[i].pts[k]; }));
    }
    btns.forEach((b, i) => b.addEventListener("click", () => pick(i)));
    pick(0);
    register({
      frame(dt) {
        const b = btns[r];
        if (b.offsetWidth) { px.t = b.offsetLeft; pw.t = b.offsetWidth; if (!pw.x) { px.x = px.t; pw.x = pw.t; } }
        pts.forEach(p => step(p, dt)); [val, dv, px, pw].forEach(s => step(s, dt));
      },
      render() {
        const W = chart.clientWidth, H = 96, n = pts.length;
        if (!W) return;
        chart.setAttribute("viewBox", `0 0 ${W} ${H}`);
        const xy = pts.map((p, i) => [4 + i / (n - 1) * (W - 8), 8 + (1 - clamp(p.x, -.05, 1.05)) * (H - 16)]);
        let d = `M${xy[0][0].toFixed(2)} ${xy[0][1].toFixed(2)}`;
        for (let i = 0; i < n - 1; i++) {
          const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
          d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
        }
        line.setAttribute("d", d);
        fill.setAttribute("d", `${d} L${xy[n - 1][0].toFixed(2)} ${H} L${xy[0][0].toFixed(2)} ${H} Z`);
        const [lx, ly] = xy[n - 1];
        dot.style.transform = `translate(${(lx - 4.5).toFixed(2)}px,${(ly - 4.5).toFixed(2)}px)`;
        big.textContent = fmt(Math.max(0, val.x));
        delta.textContent = (dv.x >= 0 ? "+" : "") + dv.x.toFixed(1) + "%";
        pill.style.transform = `translateX(${px.x.toFixed(2)}px)`;
        pill.style.width = pw.x.toFixed(2) + "px";
      },
    });
    return { pick };
  }

  // Original: #db-step-progress
  function stepProgress(root, names, start = 0) {
    const bar = root.querySelector(".mx-bar"), dotsEl = root.querySelector(".mx-dots"), namesEl = root.querySelector(".mx-names");
    const N = names.length;
    const steps = names.map((name, i) => {
      const d = document.createElement("span"); d.className = "mx-dot"; d.style.left = (i / (N - 1) * 100) + "%";
      const num = document.createElement("b"); num.textContent = i + 1; d.appendChild(num);
      d.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
      const path = d.querySelector("path"); path.style.strokeDasharray = 22;
      dotsEl.appendChild(d);
      const nm = document.createElement("span"); nm.textContent = name; nm.style.left = (i / (N - 1) * 100) + "%"; namesEl.appendChild(nm);
      return { d, num, path, nm, f: S(0, 260, 24), c: S(0, 140, 20), p: S(1, 500, 14), on: S(0, 300, 26) };
    });
    const L = S(0, 160, 22);
    let cur = -1;
    function go(i, snap) {
      i = clamp(i, 0, N - 1); if (i === cur) return; cur = i;
      L.t = i / (N - 1);
      steps.forEach((s, k) => {
        const done = k < i;
        s.f.t = done ? 1 : 0; s.on.t = k === i ? 1 : 0;
        s.nm.classList.toggle("is-on", k <= i);
        s.nm.classList.toggle("is-now", k === i);
        if (done) after(.12, () => { s.c.t = 1; }); else s.c.t = 0;
        if (snap) { s.f.x = s.f.t; s.on.x = s.on.t; s.c.x = +done; }
      });
      if (snap) L.x = L.t; else { steps[i].p.x = .7; steps[i].p.v = 6; }
    }
    go(start, true);
    register({
      frame(dt) { step(L, dt); steps.forEach(s => { step(s.f, dt); step(s.c, dt); step(s.p, dt); step(s.on, dt); }); },
      render() {
        bar.style.width = (clamp(L.x, 0, 1) * 100).toFixed(3) + "%";
        steps.forEach(s => {
          const f = clamp(s.f.x, 0, 1), o = clamp(s.on.x, 0, 1);
          s.d.style.background = f > .01 ? `color-mix(in srgb, var(--st-accepted) ${(f * 100).toFixed(1)}%, var(--mx-box))` : o > .01 ? `color-mix(in srgb, var(--primary) ${(o * 100).toFixed(1)}%, var(--mx-box))` : "";
          s.d.style.color = o > .5 ? "var(--primary-fg)" : "";
          s.num.style.opacity = (1 - f).toFixed(3);
          s.path.style.strokeDashoffset = (22 * (1 - clamp(s.c.x, 0, 1))).toFixed(2);
          s.d.style.transform = `scale(${s.p.x.toFixed(4)})`;
        });
      },
    });
    return { go, get current() { return cur; } };
  }

  // Original: #db-hold-button
  function holdButton(btn, { holdSec = 1.2, doneSec = 1.7, onComplete } = {}) {
    const fill = btn.querySelector(".mx-fill"), top = btn.querySelector(".mx-label-top");
    const FULL = btn.offsetWidth || 176, DOT = btn.offsetHeight || 36;
    const p = S(0, 260, 14), W = S(FULL, 320, 20), sc = S(1, 520, 20), shake = S(0, 700, 9);
    let mode = "idle", holding = false;
    const start = () => { if (mode !== "idle") return; holding = true; mode = "holding"; sc.t = .96; };
    function stop() {
      if (mode !== "holding") return;
      holding = false; mode = "idle"; sc.t = 1;
      if (p.x < 1) { tune(p, 260, 14); p.t = 0; shake.v += 260 * Math.min(1, p.x * 2 + .3); }
    }
    function complete() {
      holding = false; mode = "done";
      btn.classList.add("is-done");
      tune(W, 320, 20); W.t = DOT; sc.t = 1; sc.v += 2.5;
      onComplete?.();
      after(doneSec, () => { btn.classList.remove("is-done"); tune(W, 256, 20); W.t = FULL; p.x = 0; p.v = 0; p.t = 0; mode = "idle"; });
    }
    btn.addEventListener("pointerdown", e => { start(); try { btn.setPointerCapture(e.pointerId); } catch {} });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => btn.addEventListener(ev, stop));
    btn.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } });
    btn.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") stop(); });
    btn.addEventListener("contextmenu", e => e.preventDefault());
    register({
      frame(dt) {
        if (holding) { p.x = Math.min(1, p.x + dt / holdSec); p.v = 0; p.t = p.x; if (p.x >= 1) complete(); }
        else step(p, dt);
        step(W, dt); step(sc, dt); step(shake, dt);
      },
      render() {
        const w = W.x, fw = Math.max(0, p.x) * w;
        btn.style.width = w + "px";
        btn.style.transform = `translateX(${shake.x}px) scale(${sc.x})`;
        fill.style.width = fw + "px";
        top.style.clipPath = `inset(0 ${Math.max(0, w - fw)}px 0 0)`;
      },
    });
  }

  return { tabPill, segmented, sidebarCollapse, commandPalette, checkboxList, statCard, stepProgress, holdButton };
})();
