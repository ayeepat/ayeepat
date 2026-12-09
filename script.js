(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- effects on trial ----------
     morph: the three artworks become one dot shape that travels down the page. The sheet
            rolls up into the ring, then the ring closes into the ball. Wide screens only.
     shot:  the project screenshot prints itself in dots when it scrolls in, and colour
            shows through dots under the cursor.
     spin:  a dot shape can be grabbed. Drag across it to turn it, up or down to tip it; let
            go mid-drag and it keeps turning, then slows back to its own pace.
     To compare, add ?classic to the URL (?classic=morph, ?classic=shot or ?classic=spin turns
     off just that one). To switch back for good, set the effect to false here. */
  const TRIAL = { morph: true, shot: true, spin: true };
  // ?classic=morph,shot switches off the effects it names; ?classic with no known name, all of them
  const query = new URLSearchParams(location.search);
  const named = query.getAll("classic").join(",").toLowerCase().split(/[\s,]+/).filter((n) => Object.hasOwn(TRIAL, n));
  const trying = (name) => !!TRIAL[name] && (!query.has("classic") || (named.length > 0 && !named.includes(name)));

  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- hero: split the title into letters ---------- */
  document.querySelectorAll("[data-split]").forEach((el) => {
    const text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.textContent = "";
    [...text].forEach((ch, i) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--i", i);
      s.textContent = ch;
      el.appendChild(s);
    });
  });
  requestAnimationFrame(() => document.body.classList.add("ready"));

  /* ---------- scroll reveals ---------- */
  const revealIO = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          e.target.dispatchEvent(new Event("revealed"));
          revealIO.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => revealIO.observe(el));

  // Capability cells come in one by one. Cells that enter together (a desktop row)
  // are staggered; on a phone each one arrives as it scrolls into view.
  const capIO = new IntersectionObserver(
    (entries) => {
      let i = 0;
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", i++);
        e.target.classList.add("in");
        e.target.parentElement.classList.add("in");
        capIO.unobserve(e.target);
      });
    },
    { threshold: 0.2, rootMargin: "0px 0px -6% 0px" }
  );
  document.querySelectorAll(".cap").forEach((el) => capIO.observe(el));

  /* ---------- progress bar and nav state ---------- */
  const bar = document.getElementById("progress");
  const nav = document.getElementById("nav");
  let ticking = false;
  const onScroll = () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight || 1;
    bar.style.transform = `scaleX(${window.scrollY / max})`;
    nav.classList.toggle("scrolled", window.scrollY > 24);
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );
  onScroll();

  /* ---------- magnetic buttons (fine pointers only) ---------- */
  if (fine && !reduceMotion) {
    document.querySelectorAll("[data-magnet]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.22;
        const y = (e.clientY - r.top - r.height / 2) * 0.3;
        el.style.transform = `translate(${x}px, ${y}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ---------- pixel artworks ---------- */
  // Each shape maps a grid point (u, v in -1..1) and a time t to a 3D position.
  const P = [0, 0, 0];
  const wave = (u, v, t) =>
    0.42 * Math.sin(3.2 * u + t) * Math.cos(2.6 * v - t * 0.7) + 0.16 * Math.sin(5 * v + t * 0.5);
  const shapes = {
    surface(u, v, t) {
      P[0] = u * 1.1;
      P[1] = wave(u, v, t);
      P[2] = v * 1.1;
    },
    sphere(u, v, t) {
      const th = u * Math.PI;
      const ph = v * (Math.PI / 2);
      const d = 1 + 0.2 * Math.sin(4 * th + t) * Math.cos(3 * ph - t * 0.6);
      P[0] = Math.cos(ph) * Math.cos(th) * d;
      P[1] = Math.sin(ph) * d;
      P[2] = Math.cos(ph) * Math.sin(th) * d;
    },
    torus(u, v, t) {
      const th = (u + 1) * Math.PI;
      const ph = (v + 1) * Math.PI;
      const r = 0.28 + 0.07 * Math.sin(3 * th + t);
      const k = 0.7 + r * Math.cos(ph);
      P[0] = k * Math.cos(th);
      P[1] = r * Math.sin(ph);
      P[2] = k * Math.sin(th);
    },
  };

  // HSL to RGB, returns 0..255 channels
  const hsl = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const hp = ((h % 360) + 360) % 360 / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let r = 0, g = 0, b = 0;
    if (hp < 1) [r, g, b] = [c, x, 0];
    else if (hp < 2) [r, g, b] = [x, c, 0];
    else if (hp < 3) [r, g, b] = [0, c, x];
    else if (hp < 4) [r, g, b] = [0, x, c];
    else if (hp < 5) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    const m = l - c / 2;
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };

  // Touch-screen glint, in seconds and in fractions of the canvas diagonal
  const GLINT_EVERY = 5;     // one pass every 5s
  const GLINT_PASS = 2.4;    // how long a pass takes
  const GLINT_LEAD = 0.05;   // sharp front edge
  const GLINT_TAIL = 0.24;   // soft trail behind it
  const SWELL = fine ? 0.35 : 0.55; // how much a lit dot grows
  // grey range of the dots, far to near
  const FULL = [0.06, 0.78];
  const SOFT = [0.6, 0.86];
  const TILT = 0.45;                    // how far the shapes lean towards you, radians
  const PACE = reduceMotion ? 0 : 0.32; // how fast they turn on their own, radians a second

  // One shared pointer. Dots light up only near the cursor and cool down behind it.
  const pointer = { x: -9999, y: -9999 };
  const clearPointer = () => { pointer.x = pointer.y = -9999; };
  window.addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  window.addEventListener("pointerdown", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  window.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") clearPointer(); });
  window.addEventListener("pointercancel", clearPointer);
  document.documentElement.addEventListener("pointerleave", clearPointer);

  // Start a frame on a canvas whose bitmap is `canvas.width / cssWidth` times its CSS size. The
  // browser may reset a canvas's drawing state at any moment (Chrome does when it reclaims
  // graphics memory, e.g. while the tab is in the background), so the scale is not trusted to
  // survive: it is set again every frame, and the whole bitmap is cleared, not just the part
  // the old scale would reach.
  const freshFrame = (canvas, ctx, cssWidth) => {
    const scale = cssWidth > 0 ? canvas.width / cssWidth : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  };

  const makeDots = (N) => ({
    N,
    heat: new Float32Array(N * N),
    // x, y, depth and heat of each dot as last drawn; off the canvas until the first frame
    pts: Array.from({ length: N * N }, () => [-1e6, -1e6, 0, 0]),
  });

  // How a shape is turned: `angle` round its upright axis, `tilt` towards the viewer. Left
  // alone it turns at PACE. A fling (see drag to spin) sets `spin` faster and it slows back
  // to PACE; a tip springs back to TILT.
  const makeTurn = (angle) => ({ angle, tilt: TILT, spin: PACE, lean: 0, held: false });
  function coast(turn, dt) {
    if (turn.held) return;
    turn.spin += (PACE - turn.spin) * (1 - Math.exp(-dt * 1.1));
    turn.angle += turn.spin * dt;
    // the tip is a damped spring, so it settles with a small overshoot. With reduced motion
    // a shape stays where it was left.
    if (turn.tilt !== TILT && !reduceMotion) {
      turn.lean += (-(turn.tilt - TILT) * 32 - turn.lean * 7.5) * dt;
      turn.tilt += turn.lean * dt;
      if (Math.abs(turn.tilt - TILT) < 1e-4 && Math.abs(turn.lean) < 1e-3) {
        turn.tilt = TILT;
        turn.lean = 0;
      }
    }
  }

  // The shapes that can be grabbed, each as { turn, live(), size(), reach(x, y) }: its turn,
  // whether it is being drawn, the size of its square, and how far a point on screen is from
  // its nearest dot.
  const spinners = [];
  // how far (CSS pixels) (x, y) is from the nearest dot drawn last frame, skipping dots
  // that `hidden(y)` says are covered
  const reach = (dots, x, y, hidden) => {
    let best = Infinity;
    for (const q of dots.pts) {
      if (hidden && hidden(q[1])) continue;
      const d = (q[0] - x) * (q[0] - x) + (q[1] - y) * (q[1] - y);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  };

  // Draws one dot shape, fitted to the square `box` (canvas pixels) and turned by `turn`.
  // (mx, my) is the pointer in the same pixels; dots near it heat up and keep their heat
  // between frames.
  function paintDots(ctx, dots, fn, box, mx, my, tone, t, turn, dt) {
    const { N, heat, pts } = dots;
    const S = box.size;
    const radius = Math.max(64, S * 0.17);
    const near = mx > box.x - radius && my > box.y - radius && mx < box.x + S + radius && my < box.y + S + radius;
    const decay = Math.exp(-dt * 1.5);

    // touch screens: a band of colour crosses corner to corner every few seconds.
    // The travel range hugs the shape (it sits roughly between 0.15 and 0.85 on the
    // diagonal), so the whole pass is spent on dots instead of empty canvas.
    let band = -1;
    if (!fine && !reduceMotion) {
      const phase = (t % GLINT_EVERY) / GLINT_PASS;
      if (phase < 1) band = 0.08 + (0.8 + GLINT_TAIL) * phase;
    }

    const s = S * 0.34;
    const cx = box.x + S / 2;
    const cy = box.y + S / 2;
    const cosA = Math.cos(turn.angle);
    const sinA = Math.sin(turn.angle);
    const cosT = Math.cos(turn.tilt);
    const sinT = Math.sin(turn.tilt);
    const cell = (s * 2.1) / N;
    const [toneLo, toneHi] = tone;

    let k = 0;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++, k++) {
        const u = (i / (N - 1)) * 2 - 1;
        const v = (j / (N - 1)) * 2 - 1;
        fn(u, v, t * 0.8);
        const x = P[0], y = P[1], z = P[2];
        const x1 = x * cosA + z * sinA;
        const z1 = -x * sinA + z * cosA;
        const y2 = y * cosT - z1 * sinT;
        const z2 = y * sinT + z1 * cosT;
        const p = 1 / (1 + z2 * 0.28);
        const px = cx + x1 * s * p;
        const py = cy + y2 * s * p;

        let f = 0;
        if (near) {
          const d = Math.hypot(px - mx, py - my);
          if (d < radius) { f = 1 - d / radius; f = f * f * (3 - 2 * f); }
        }
        let hk = Math.max(heat[k] * decay, f);
        heat[k] = hk;
        // the band is not stored as heat: a crisp leading edge, then a tail that fades behind it
        if (band >= 0) {
          const d = (px - box.x + py - box.y) / (2 * S) - band;
          let b = d > 0 ? 1 - d / GLINT_LEAD : 1 + d / GLINT_TAIL;
          if (b > 0) { b = b * b * (3 - 2 * b); if (b > hk) hk = b; }
        }

        const q = pts[k];
        q[0] = px; q[1] = py; q[2] = z2; q[3] = hk;
      }
    }
    pts.sort((a, b) => a[2] - b[2]);

    for (let n = 0; n < pts.length; n++) {
      const q = pts[n];
      const z = q[2];
      const mix = q[3];
      const g = Math.min(1, Math.max(0, (z + 1.3) / 2.6));
      const sz = cell * (0.45 + 0.6 * g) * (1 + SWELL * mix);
      const m = (toneLo + (toneHi - toneLo) * g) * 255;
      if (mix < 0.01) {
        ctx.fillStyle = `rgb(${m | 0},${m | 0},${m | 0})`;
      } else {
        const [r, gg, b] = hsl(190 + 200 * g + t * 6, 0.85, 0.3 + 0.3 * g);
        ctx.fillStyle = `rgb(${(m + (r - m) * mix) | 0},${(m + (gg - m) * mix) | 0},${(m + (b - m) * mix) | 0})`;
      }
      ctx.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz);
    }
  }

  function createArt(host) {
    const canvas = host.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const fn = shapes[host.dataset.art];
    const tone = host.dataset.tone === "soft" ? SOFT : FULL;
    const dots = makeDots(Math.min(Number(host.dataset.n) || 48, window.innerWidth < 620 ? 38 : 999));
    const seed = Math.random() * 10;
    const turn = makeTurn(seed);
    let W = 0, H = 0;
    let last = 0;
    let running = false;
    let raf = 0;
    let visible = false;
    let suspended = false;

    const size = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const paint = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const t = reduceMotion ? seed : now / 1000 + seed;
      coast(turn, dt);

      freshFrame(canvas, ctx, W);
      const rect = canvas.getBoundingClientRect();
      const m = Math.min(W, H);
      const box = { x: (W - m) / 2, y: (H - m) / 2, size: m };
      paintDots(ctx, dots, fn, box, pointer.x - rect.left, pointer.y - rect.top, tone, t, turn, dt);
    };
    const frame = (now) => {
      if (!running) return;
      paint(now);
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    size();
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        visible = e.isIntersecting;
        if (visible && !suspended) start();
        else stop();
      }),
      { threshold: 0 }
    ).observe(host);

    spinners.push({
      turn,
      live: () => running,
      size: () => Math.min(W, H),
      reach(x, y) {
        const r = canvas.getBoundingClientRect();
        return reach(dots, x - r.left, y - r.top);
      },
    });

    // the travelling shape takes over from the artworks on wide screens
    return {
      suspend(on) {
        suspended = on;
        if (on) stop();
        else if (visible) start();
      },
      // a suspended artwork has nothing on its canvas; draw it once for printing
      paintOnce() {
        paint(performance.now());
      },
    };
  }

  const arts = [...document.querySelectorAll("[data-art]")].map(createArt);

  /* ---------- one shape for the page (trial: morph) ---------- */
  // The hero, Capabilities and Contact artworks become stops for one dot shape on a fixed
  // canvas behind the page. Between two stops the shape holds the middle of the screen while
  // the page scrolls past, gliding from one stop's spot and size to the next and changing
  // form on the way. Selected work slides over it like a sheet of paper, from its rule down
  // to the Capabilities rule, so it never sits behind the project text.
  const TAU = Math.PI * 2;
  const RING = 0.7;  // the torus: ring radius
  const TUBE = 0.28; //            tube radius
  // A strip bent onto a circle of curvature k: where the point at arc length x lands,
  // along the strip and off it. Both stay finite as k goes to 0, the flat strip.
  const along = (k, x) => (Math.abs(k) < 1e-6 ? x : Math.sin(k * x) / k);
  const lift = (k, x) => (Math.abs(k) < 1e-6 ? 0.5 * k * x * x : (1 - Math.cos(k * x)) / k);
  // the average lift over a strip of length L, used to keep the rolling sheet centred
  const meanLift = (k, L) => {
    const h = (k * L) / 2;
    return Math.abs(h) < 1e-4 ? (k * L * L) / 24 : (1 - Math.sin(h) / h) / k;
  };
  const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

  // k runs from 0 (the hero's sheet) through 1 (the ring) to 2 (the ball).
  function morph(u, v, t, k) {
    if (k <= 1) {
      // Roll the sheet like making a donut: v curls into a tube first, then the tube bends
      // round into the ring. Doing both at once would fling the corners outwards. The sheet
      // also shrinks along v and, late, stretches along u, so it closes at the torus's radii.
      const tube = smooth(k / 0.55);
      const ring = smooth((k - 0.35) / 0.65);
      const Lu = 2.2 + (TAU * RING - 2.2) * ring * ring;
      const Lv = 2.2 + (TAU * TUBE - 2.2) * tube;
      const ku = (ring * TAU) / Lu;
      const kv = (tube * TAU) / Lv;
      const a = (Lu * u) / 2;
      const b = (Lv * v) / 2;
      const nx = Math.sin(ku * a); // the sheet's v direction, which ends up
      const nz = Math.cos(ku * a); // pointing out of the ring
      const sb = Math.sin(kv * b);
      const cb = Math.cos(kv * b);
      const th = Math.PI / 2 - ku * a;
      // surface detail, along the tube's outward direction: the sheet's waves fade out
      // as the ring's wobble fades in
      const w = k * 0.07 * Math.sin(3 * th + t) - (1 - k) * wave(u, v, t);
      const out = along(kv, b) + w * sb;
      P[0] = along(ku, a) + out * nx;
      P[1] = lift(kv, b) - w * cb - meanLift(kv, Lv);
      P[2] = -lift(ku, a) + out * nz + meanLift(ku, Lu);
    } else {
      // Close the ring: the hole shrinks to nothing while the tube swells into the ball. The
      // tube also opens along its top seam and spreads from pole to pole, so the ball ends up
      // laid out like the old sphere, in rings of latitude, instead of folding onto itself.
      const g = k - 1;
      const th = Math.PI / 2 - Math.PI * u;
      const ph = (Math.PI * v - Math.PI / 2) * (1 - g) + ((Math.PI * v) / 2) * g;
      const r =
        TUBE + (1 - TUBE) * g +
        (1 - g) * 0.07 * Math.sin(3 * th + t) +
        g * 0.2 * Math.sin(4 * th + t) * Math.cos(3 * ph - t * 0.6);
      const q = RING * (1 - g) + r * Math.cos(ph);
      P[0] = q * Math.cos(th);
      P[1] = r * Math.sin(ph);
      P[2] = q * Math.sin(th);
    }
  }

  function createField(hosts, paper) {
    const canvas = document.createElement("canvas");
    canvas.className = "field";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    const ctx = canvas.getContext("2d");
    const dots = makeDots(Math.max(...hosts.map((h) => Number(h.dataset.n) || 48)));
    const seed = Math.random() * 10;
    const turn = makeTurn(seed);
    let k = 0;
    const fn = (u, v, t) => morph(u, v, t, k);
    let W = 0, H = 0;
    let last = 0;
    let running = false;
    let raf = 0;
    let stops = [];   // the artworks' squares, in page pixels
    let at = [];      // the scroll position where the shape sits on each stop
    let cover = null; // [top, bottom] of the paper it slides under, in page pixels
    let drawn = null; // last frame: the shape's size and the band of screen the paper hid,
                      // or null when the shape was off screen or all under the paper

    const measure = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== W || h !== H || canvas.width !== Math.round(w * dpr)) {
        W = w;
        H = h;
        canvas.width = Math.max(1, Math.round(W * dpr));
        canvas.height = Math.max(1, Math.round(H * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const sy = window.scrollY;
      stops = hosts.map((el) => {
        const r = el.getBoundingClientRect();
        const size = Math.min(r.width, r.height);
        return { x: r.left + (r.width - size) / 2, y: r.top + sy + (r.height - size) / 2, size };
      });
      // Each stop is reached when its centre crosses the middle of the screen. Stops the page
      // is too short to reach are pulled earlier, keeping a gap so every change still plays.
      const end = Math.max(0, root.scrollHeight - window.innerHeight);
      const gap = H * 0.3;
      const n = stops.length;
      at = stops.map((st) => st.y + st.size / 2 - H / 2);
      at[n - 1] = Math.min(at[n - 1], end);
      for (let i = n - 2; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - gap);
      for (let i = 0; i < n; i++) at[i] = Math.max(at[i], i ? at[i - 1] : 0);
      cover = paper.every(Boolean) ? paper.map((el) => el.getBoundingClientRect().top + sy) : null;
    };

    // where the shape is at scroll position s: its square on screen and its form k
    const place = (s) => {
      let i = 0;
      while (i < stops.length - 2 && s > at[i + 1]) i++;
      const span = at[i + 1] - at[i];
      const p = s <= at[i] ? 0 : s >= at[i + 1] || span <= 0 ? 1 : (s - at[i]) / span;
      const A = stops[i];
      const B = stops[i + 1];
      return {
        k: i + smooth(p),
        x: A.x + (B.x - A.x) * p,
        y: A.y + (B.y - A.y) * p - s,
        size: A.size + (B.size - A.size) * p,
      };
    };

    const draw = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const t = now / 1000 + seed;
      coast(turn, dt);
      freshFrame(canvas, ctx, W);

      const s = window.scrollY;
      const box = place(s);
      k = box.k;
      const top = cover ? cover[0] - s : 0;
      const bottom = cover ? cover[1] - s : 0;
      const away = box.y > H || box.y + box.size < 0 || box.x > W || box.x + box.size < 0;
      if (away || (box.y >= top && box.y + box.size <= bottom)) {
        // off screen or all under the paper: drop any glow, so none flashes up when it returns
        dots.heat.fill(0);
        drawn = null;
        return;
      }

      const e = Math.min(1, k); // full tone on the sheet, soft from the ring on
      const tone = [FULL[0] + (SOFT[0] - FULL[0]) * e, FULL[1] + (SOFT[1] - FULL[1]) * e];
      const paper = top < H && bottom > 0;
      ctx.save();
      try {
        if (paper) {
          ctx.beginPath();
          ctx.rect(0, 0, W, Math.max(0, top));
          ctx.rect(0, bottom, W, Math.max(0, H - bottom));
          ctx.clip();
        }
        paintDots(ctx, dots, fn, box, pointer.x, pointer.y, tone, t, turn, dt);
      } finally {
        ctx.restore(); // a clip left behind would stop later frames from clearing
      }
      drawn = { size: box.size, top: paper ? top : 0, bottom: paper ? bottom : 0 };
    };

    const frame = (now) => {
      if (!running) return;
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    // layout changed: re-measure and redraw at once, so the resized canvas never shows blank
    const refit = () => {
      if (!running) return;
      measure();
      draw(performance.now());
    };

    window.addEventListener("resize", refit);
    window.addEventListener("load", refit);
    new ResizeObserver(refit).observe(document.body);
    if (document.fonts) document.fonts.ready.then(refit);

    spinners.push({
      turn,
      live: () => running && drawn !== null,
      size: () => (drawn ? drawn.size : 0),
      // dots under the paper can't be seen, so they can't be grabbed
      reach: (x, y) => reach(dots, x, y, (py) => py > drawn.top && py < drawn.bottom),
    });

    return {
      start() {
        if (running) return;
        running = true;
        last = 0;
        measure();
        raf = requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
        freshFrame(canvas, ctx, W);
      },
    };
  }

  if (trying("morph") && !reduceMotion) {
    const hosts = ["surface", "torus", "sphere"].map((name) => document.querySelector(`[data-art="${name}"]`));
    if (hosts.every(Boolean)) {
      const field = createField(hosts, [
        document.querySelector("#work .section-head"),
        document.querySelector("#toolkit .section-head"),
      ]);
      // exactly the widths where the stylesheet keeps the two-column layout
      const wide = matchMedia("not all and (max-width: 920px)");
      const apply = () => {
        root.classList.toggle("field-on", wide.matches);
        arts.forEach((art) => art.suspend(wide.matches));
        if (wide.matches) field.start();
        else field.stop();
      };
      wide.addEventListener("change", apply);
      apply();
      window.addEventListener("beforeprint", () => arts.forEach((art) => art.paintOnce()));
    }
  }

  /* ---------- drag to spin (trial: spin) ---------- */
  // A press near a dot grabs its shape: drag across to turn it, up or down to tip it. While
  // held it follows the hand; let go mid-drag and it keeps the speed of the throw (see coast).
  // Only a press on the page's background counts, never one on text, links, the nav or the
  // capability cells. A finger can only turn the hero shape, whose area passes sideways drags
  // to here and keeps up-and-down ones for scrolling (see styles.css).
  if (trying("spin")) {
    const GRAB = 28;                             // how near a dot a press must land, CSS px
    const SLOP = { mouse: 3, pen: 4, touch: 8 }; // how far a press moves before it drags
    const MAX_SPIN = 12;                         // fastest throw, radians a second
    const MAX_LEAN = 6;
    const TIP = [-0.35, 1.35];                   // how far a shape can be tipped, radians
    const CONTENT = "a, button, input, textarea, select, label, summary, p, h1, h2, h3, li, img, .caps, .nav, .project";
    const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
    const onBackground = (el) => !(el instanceof Element) || !el.closest(CONTENT);
    // the shape with a dot nearest (x, y), if one is near enough
    const grabbable = (x, y) => {
      let best = null;
      let near = GRAB;
      for (const s of spinners) {
        if (!s.live()) continue;
        const d = s.reach(x, y);
        if (d < near) {
          near = d;
          best = s;
        }
      }
      return best;
    };

    root.classList.add("spin-on");
    let press = null; // a press on a shape; it becomes a drag once it moves past SLOP

    // an open hand over a shape that can be grabbed
    let mouse = null;
    let queued = false;
    const hover = () => {
      queued = false;
      const over = !press && mouse &&
        onBackground(document.elementFromPoint(mouse.x, mouse.y)) && grabbable(mouse.x, mouse.y);
      root.classList.toggle("spin-over", !!over);
    };
    const queueHover = () => {
      if (queued || !mouse) return;
      queued = true;
      requestAnimationFrame(hover);
    };

    window.addEventListener("pointerdown", (e) => {
      if (press || !e.isPrimary || e.button !== 0 || !onBackground(e.target)) return;
      const s = grabbable(e.clientX, e.clientY);
      if (!s) return;
      if (e.pointerType === "mouse") e.preventDefault(); // no text selection
      press = { s, id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, held: false, per: 0, trail: [] };
      try {
        e.target.setPointerCapture(e.pointerId); // keep the drag when the hand leaves the window
      } catch {}
    });

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        mouse = { x: e.clientX, y: e.clientY };
        queueHover();
      }
      if (!press || e.pointerId !== press.id) return;
      const dx = e.clientX - press.x;
      const dy = e.clientY - press.y;
      const turn = press.s.turn;
      if (!press.held) {
        if (Math.hypot(dx, dy) < (SLOP[press.type] || 4)) return;
        press.held = turn.held = true;
        // radians per pixel, so the dots under the hand keep up with it
        press.per = 1 / Math.max(60, press.s.size() * 0.34);
        root.classList.add("spin-held");
      } else {
        turn.angle += dx * press.per;
        turn.tilt = clamp(turn.tilt - dy * press.per, TIP[0], TIP[1]);
      }
      press.x = e.clientX;
      press.y = e.clientY;
      // the last 100 ms of the drag, to measure the throw
      press.trail.push([e.timeStamp, e.clientX, e.clientY]);
      while (press.trail.length > 2 && e.timeStamp - press.trail[0][0] > 100) press.trail.shift();
    }, { passive: true });

    const release = (e, thrown) => {
      if (!press || (e && e.pointerId !== press.id)) return;
      const { s, held, per, trail } = press;
      press = null;
      root.classList.remove("spin-held");
      queueHover();
      if (!held) return;
      const turn = s.turn;
      turn.held = false;
      turn.spin = 0; // eases back up to PACE
      turn.lean = 0;
      // the hand's speed over its last 100 ms, unless it stopped before letting go
      const end = trail[trail.length - 1];
      if (thrown && !reduceMotion && trail.length > 1 && e.timeStamp - end[0] < 80) {
        const [t0, x0, y0] = trail[0];
        const span = (end[0] - t0) / 1000;
        if (span > 0) {
          turn.spin = clamp(((end[1] - x0) / span) * per, -MAX_SPIN, MAX_SPIN);
          turn.lean = clamp((-(end[2] - y0) / span) * per, -MAX_LEAN, MAX_LEAN);
        }
      }
    };
    window.addEventListener("pointerup", (e) => release(e, true));
    window.addEventListener("pointercancel", (e) => release(e, false));
    window.addEventListener("blur", () => release(null, false));
    window.addEventListener("scroll", queueHover, { passive: true });
    root.addEventListener("pointerleave", () => {
      mouse = null;
      root.classList.remove("spin-over");
    });
  }

  /* ---------- the project screenshot in dots (trial: shot) ---------- */
  // When the project scrolls in, the screenshot is printed in square dots that get finer
  // until the real image takes over. After that, colour shows through dots under the
  // cursor and cools back to grey behind it, the way the artworks do.
  const BUILD = [40, 28, 20, 14, 10, 7, 5]; // dot pitch of each printing step, CSS pixels
  const BUILD_STEP = 0.11;                    // seconds per step
  const HANDOVER = 0.5;                       // seconds for the dots to give way to the image
  const PITCH = 9;                            // dot pitch of the colour under the cursor
  const SAMPLE = 360;                         // width of the small copy the darkness is read from

  function createShot(media) {
    const img = media.querySelector("img");
    const project = media.closest(".project");
    if (!img || !project) return;
    const canvas = document.createElement("canvas");
    canvas.className = "shot";
    canvas.setAttribute("aria-hidden", "true");
    media.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const ink = getComputedStyle(root).getPropertyValue("--ink").trim() || "#111110";

    let W = 0, H = 0;
    let cols = 0, rows = 0;
    let heat = new Float32Array(0);
    let file = null;    // the screenshot's bytes, so copies can be decoded off the main thread
    let reading = null; // the darkness table, being read
    let dark = null;    // summed-area table of the screenshot's darkness
    let DW = 0, DH = 0;
    let colour = null;  // the screenshot at the canvas's pixel size, in colour
    let colourFor = ""; // the canvas size `colour` is made for
    let print = null;   // the finest printing step, kept for the handover
    let phase = "wait"; // wait → print → handover → done
    let t0 = 0;
    let shown = -1;
    let last = 0;
    let raf = 0;
    let timer = 0;
    let visible = false;
    let seen = "";      // where the pointer and the image were last frame

    // A copy of the screenshot w by h pixels. Where the browser can, the file is decoded and
    // shrunk off the main thread; otherwise the image is shrunk here, by halves (one big jump
    // would skip pixels), and the last step is left to whoever draws the copy.
    const copy = async (w, h, quality) => {
      try {
        if (!file) file = await (await fetch(img.currentSrc || img.src)).blob();
        return await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: quality });
      } catch {
        let src = img;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        while (sw >= w * 2) {
          sw = Math.round(sw / 2);
          sh = Math.round(sh / 2);
          const c = document.createElement("canvas");
          c.width = sw;
          c.height = sh;
          c.getContext("2d").drawImage(src, 0, 0, sw, sh);
          src = c;
        }
        return src;
      }
    };

    // the darkness of a small copy, summed so the average under any square costs four lookups
    const read = async () => {
      const w = Math.min(SAMPLE, img.naturalWidth);
      const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
      const src = await copy(w, h, "medium");
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cx = c.getContext("2d", { willReadFrequently: true });
      cx.drawImage(src, 0, 0, w, h);
      const px = cx.getImageData(0, 0, w, h).data;
      const table = new Float64Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) {
        let row = 0;
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          row += 1 - (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
          table[(y + 1) * (w + 1) + x + 1] = table[y * (w + 1) + x + 1] + row;
        }
      }
      DW = w;
      DH = h;
      dark = table;
    };
    const ready = () => (reading ||= read());

    // the colour under the cursor, made ahead of the first hover and again after a resize
    const makeColour = async () => {
      if (!img.naturalWidth || W === 0) return;
      const key = `${canvas.width}x${canvas.height}`;
      if (colourFor === key) return;
      colourFor = key;
      const layer = await copy(canvas.width, canvas.height, "high");
      if (colourFor !== key) return; // resized in the meantime
      colour = layer;
      wake();
    };

    // average darkness of a rectangle given in CSS pixels
    const darkness = (x0, y0, x1, y1) => {
      const ax = Math.min(DW - 1, Math.floor((x0 / W) * DW));
      const ay = Math.min(DH - 1, Math.floor((y0 / H) * DH));
      const bx = Math.max(ax + 1, Math.min(DW, Math.round((x1 / W) * DW)));
      const by = Math.max(ay + 1, Math.min(DH, Math.round((y1 / H) * DH)));
      const S = DW + 1;
      return (dark[by * S + bx] - dark[ay * S + bx] - dark[by * S + ax] + dark[ay * S + ax]) / ((bx - ax) * (by - ay));
    };

    // Ink squares whose area follows the darkness underneath, like a print halftone. The grid
    // is centred, so the cells cut by the edges are cut evenly and keep their neighbours' tone.
    const halftone = (pitch) => {
      freshFrame(canvas, ctx, W);
      ctx.fillStyle = ink;
      const x0 = (W - Math.ceil(W / pitch) * pitch) / 2;
      const y0 = (H - Math.ceil(H / pitch) * pitch) / 2;
      for (let y = y0; y < H; y += pitch) {
        for (let x = x0; x < W; x += pitch) {
          const d = darkness(Math.max(0, x), Math.max(0, y), Math.min(W, x + pitch), Math.min(H, y + pitch));
          const side = pitch * Math.sqrt(Math.max(0, d)) * 0.92;
          if (side > 0.5) ctx.fillRect(x + (pitch - side) / 2, y + (pitch - side) / 2, side, side);
        }
      }
    };

    const size = () => {
      W = canvas.clientWidth; // layout size, without the hover zoom
      H = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(W / PITCH);
      rows = Math.ceil(H / PITCH);
      heat = new Float32Array(cols * rows);
      colour = null;
      colourFor = "";
      print = null;
      shown = -1;
      seen = "";
      if (phase === "done") makeColour();
      wake();
    };

    // colour shows through squares that grow with heat, so the edge of the spot is dotted
    const spot = (now, dt) => {
      const r = canvas.getBoundingClientRect(); // includes the hover zoom
      const zoom = r.width / W || 1;
      const mx = (pointer.x - r.left) / zoom;
      const my = (pointer.y - r.top) / zoom;
      const over = pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      const where = `${pointer.x},${pointer.y},${r.left},${r.top},${r.width}`;
      const moved = over && where !== seen; // the cursor moved over the image, or the image under it
      seen = where;
      const radius = Math.max(56, W * 0.11);
      const decay = Math.exp(-dt * 1.5);

      // Touch screens: a band of colour sweeps across every few seconds, as on the artworks. It
      // starts just outside the top-left corner, so its position is negative at first.
      const glint = !fine && !reduceMotion && visible;
      const g = ((now / 1000) % GLINT_EVERY) / GLINT_PASS;
      const passing = glint && g < 1;
      const band = -GLINT_LEAD + (1 + GLINT_LEAD + GLINT_TAIL) * g;

      freshFrame(canvas, ctx, W);
      const path = new Path2D(); // the lit squares; colour is drawn through them
      let cooling = false;
      let lit = false;
      for (let j = 0, n = 0; j < rows; j++) {
        const y = (j + 0.5) * PITCH;
        for (let i = 0; i < cols; i++, n++) {
          const x = (i + 0.5) * PITCH;
          let f = 0;
          if (over) {
            const d = Math.hypot(x - mx, y - my);
            if (d < radius) { f = 1 - d / radius; f = f * f * (3 - 2 * f); }
          }
          const kept = heat[n] * decay;
          let h = kept > f ? kept : f;
          if (kept > f && kept > 0.01) cooling = true; // still fading behind the cursor
          heat[n] = h;
          if (passing) {
            const d = (x / W + y / H) / 2 - band;
            let b = d > 0 ? 1 - d / GLINT_LEAD : 1 + d / GLINT_TAIL;
            if (b > 0) { b = b * b * (3 - 2 * b); if (b > h) h = b; }
          }
          if (h > 0.02) {
            const side = Math.min(1, h * 1.25) * PITCH + 0.5;
            path.rect(x - side / 2, y - side / 2, side, side);
            lit = true;
          }
        }
      }
      if (lit && colour) {
        ctx.save();
        try {
          ctx.clip(path);
          ctx.drawImage(colour, 0, 0, W, H);
        } finally {
          ctx.restore(); // a clip left behind would stop later frames from clearing
        }
      }

      // between two glint passes there is nothing to change: sleep until the next one
      if (glint && !passing && !moved && !cooling) {
        timer = setTimeout(wake, (GLINT_EVERY - ((now / 1000) % GLINT_EVERY)) * 1000);
        return false;
      }
      return moved || cooling || passing;
    };

    // one frame; returns whether another is needed
    const draw = (now) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      if (phase === "print") {
        // a frame's time can trail performance.now() slightly, hence the floor at 0
        const step = Math.max(0, Math.floor((now - t0) / 1000 / BUILD_STEP));
        if (step < BUILD.length) {
          if (step !== shown) {
            halftone(BUILD[step]);
            shown = step;
          }
          return true;
        }
        // keep the finest print to fade out while the image fades in underneath
        print = document.createElement("canvas");
        print.width = canvas.width;
        print.height = canvas.height;
        print.getContext("2d").drawImage(canvas, 0, 0);
        media.classList.add("built");
        phase = "handover";
        t0 = now;
        makeColour();
      }
      if (phase === "handover") {
        const q = (now - t0) / 1000 / HANDOVER;
        freshFrame(canvas, ctx, W);
        if (q < 1) {
          if (print) {
            ctx.globalAlpha = 1 - smooth(q);
            ctx.drawImage(print, 0, 0, W, H);
            ctx.globalAlpha = 1;
          }
          return true;
        }
        print = null;
        phase = "done";
      }
      if (phase === "done") return spot(now, dt);
      return false;
    };

    const tick = (now) => {
      raf = 0;
      if (draw(now)) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    function wake() {
      clearTimeout(timer);
      if (!raf && phase !== "wait" && W > 0) raf = requestAnimationFrame(tick);
    }

    // the image failed or cannot be read: show it the way the browser does, without dots
    const finish = () => {
      media.classList.add("built");
      phase = "done";
    };
    const begin = () => {
      if (phase !== "wait") return;
      if (img.complete && !img.naturalWidth) return finish();
      const go = () =>
        ready().then(() => {
          if (phase !== "wait") return;
          if (reduceMotion) {
            finish();
            makeColour();
            return;
          }
          phase = "print";
          t0 = performance.now();
          shown = -1;
          wake();
        }, finish);
      if (img.complete) go();
      else {
        img.addEventListener("load", go, { once: true });
        img.addEventListener("error", finish, { once: true });
      }
    };

    // read the screenshot as soon as it has loaded, so the dots are ready when it scrolls in
    const preload = () => ready().catch(() => {});
    if (img.complete && img.naturalWidth) preload();
    else img.addEventListener("load", preload, { once: true });

    new ResizeObserver(size).observe(canvas);
    // the browser dropped the canvas and gave it back empty: rebuild what was cached with it
    canvas.addEventListener("contextrestored", () => {
      colour = null;
      colourFor = "";
      print = null;
      shown = -1;
      if (phase === "done") makeColour();
      wake();
    });
    new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        visible = e.isIntersecting;
        if (visible) wake();
      }),
      { threshold: 0 }
    ).observe(media);
    media.addEventListener("pointerenter", wake);
    media.addEventListener("pointermove", wake);
    // a still cursor over a scrolling page still travels across the image
    window.addEventListener("scroll", () => { if (phase === "done") wake(); }, { passive: true });
    if (project.classList.contains("in")) begin();
    else project.addEventListener("revealed", begin, { once: true });
  }

  // the class goes on last, so if anything above fails the page keeps the classic styles
  if (trying("shot")) {
    root.classList.add("fx-shot");
    document.querySelectorAll(".project-media").forEach(createShot);
  }
})();
