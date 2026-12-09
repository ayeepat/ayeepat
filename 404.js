/* ---------- the 404 page: the dot sheet has come apart ----------
   The sheet from the top of the home page, in loose dots. When the page opens it is whole for
   a moment, then comes apart corner to corner. The loose dots drift around where it was and
   fly back into place under the cursor, lit up the way the home page's dots are, then cool
   and work loose again behind it. On touch screens a finger does the same, and every few
   seconds a band sweeps across and pulls a strip of it together. The sheet, its greys and
   its colours are the home page's (script.js).
   On trial: the line in 404.html's head switches it on unless the address has ?classic. To
   switch back for good, delete that line and the script tag at the end of 404.html. */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains("lost-on")) return;
  const canvas = document.querySelector(".nf-art canvas");
  const ctx = canvas && canvas.getContext("2d");
  if (!ctx) return;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const N = window.innerWidth < 620 ? 38 : 50; // dots along each side of the sheet
  const SCALE = 0.62;        // the sheet's square as a share of the canvas; the rest is room to drift
  const FULL = [0.06, 0.78]; // greys of a dot in its place, far to near, as on the home page
  const LOOSE = [0.52, 0.8]; // paler greys for a loose one
  const PAPER = [246, 246, 244];
  const TILT_COS = Math.cos(0.45);
  const TILT_SIN = Math.sin(0.45);
  const RISE = 7;            // how fast a dot flies back into place, per second
  const FALL = 0.6;          // how fast it works loose again, per second
  // the touch-screen band, timed as on the home page: a pass every 5 s that takes 2.4 s,
  // with a sharp front edge and a soft trail
  const GLINT_EVERY = 5;
  const GLINT_PASS = 2.4;
  const GLINT_LEAD = 0.05;
  const GLINT_TAIL = 0.24;

  const wave = (u, v, t) =>
    0.42 * Math.sin(3.2 * u + t) * Math.cos(2.6 * v - t * 0.7) + 0.16 * Math.sin(5 * v + t * 0.5);
  const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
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

  // Each dot's way out: a random direction and distance from its place, sagging a little as if
  // it had dropped, and a slow wobble of its own. `free` is when it comes loose as the page
  // opens: corner to corner, a little out of step.
  const count = N * N;
  const out = new Float32Array(count * 3);
  const wob = new Float32Array(count * 3);
  const free = new Float32Array(count);
  const pull = new Float32Array(count).fill(reduceMotion ? 0 : 1); // 1 in its place, 0 loose
  // colour, as on the home page: a dot lights up near the cursor and cools behind it
  const heat = new Float32Array(count);
  for (let i = 0, k = 0; i < N; i++) {
    for (let j = 0; j < N; j++, k++) {
      const z = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const m = 0.18 + 0.42 * Math.random();
      out[k * 3] = r * Math.cos(a) * m;
      out[k * 3 + 1] = z * m * 0.7 + 0.18;
      out[k * 3 + 2] = r * Math.sin(a) * m;
      for (let n = 0; n < 3; n++) wob[k * 3 + n] = Math.random() * Math.PI * 2;
      free[k] = reduceMotion ? 0 : 0.7 + 1.3 * ((i + j) / (2 * (N - 1))) + 0.35 * Math.random();
    }
  }
  const pts = Array.from({ length: count }, () => [0, 0, 0, 0, 0]); // x, y, depth, pull, heat

  // one shared pointer, as on the home page; a finger counts only while it is down
  const pointer = { x: -9999, y: -9999 };
  const clear = () => { pointer.x = pointer.y = -9999; };
  const track = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; };
  window.addEventListener("pointermove", track, { passive: true });
  window.addEventListener("pointerdown", track, { passive: true });
  window.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") clear(); });
  window.addEventListener("pointercancel", clear);
  root.addEventListener("pointerleave", clear);

  let W = 0, H = 0;
  const size = () => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
  };

  const seed = Math.random() * 10;
  let angle = seed;
  let begun = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  const P = [0, 0, 0]; // a projected point: x and y on the canvas, and its depth

  const paint = (now) => {
    if (!begun) begun = now;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const time = (now - begun) / 1000;
    const t = reduceMotion ? seed : now / 1000 + seed;
    if (!reduceMotion) angle += dt * 0.2;

    // the scale is set again every frame and the whole bitmap cleared: the browser may reset a
    // canvas's drawing state at any moment (see freshFrame in script.js)
    const scale = W > 0 ? canvas.width / W : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (W === 0 || H === 0) return;

    const S = Math.min(W, H) * SCALE;
    const s = S * 0.34;
    const cx = W / 2;
    const cy = H / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cell = (s * 2.1) / N;
    const rect = canvas.getBoundingClientRect();
    const mx = pointer.x - rect.left;
    const my = pointer.y - rect.top;
    const radius = Math.max(70, S * 0.32);
    const rise = 1 - Math.exp(-dt * RISE);
    const fall = Math.exp(-dt * FALL);
    const cool = Math.exp(-dt * 1.5); // the home page's rate
    let band = -1;
    if (!fine && !reduceMotion) {
      const phase = ((now / 1000) % GLINT_EVERY) / GLINT_PASS;
      if (phase < 1) band = 0.08 + (0.8 + GLINT_TAIL) * phase;
    }

    // a point of the sheet's space onto the canvas, turned and tilted as on the home page. Loose
    // dots can stray deeper than the sheet, so the perspective is held to the sheet's depth.
    const project = (x, y, z) => {
      const x1 = x * cosA + z * sinA;
      const z1 = -x * sinA + z * cosA;
      const y2 = y * TILT_COS - z1 * TILT_SIN;
      const z2 = y * TILT_SIN + z1 * TILT_COS;
      const p = 1 / (1 + Math.max(-1.3, Math.min(1.3, z2)) * 0.28);
      P[0] = cx + x1 * s * p;
      P[1] = cy + y2 * s * p;
      P[2] = z2;
    };

    for (let i = 0, k = 0; i < N; i++) {
      for (let j = 0; j < N; j++, k++) {
        const u = (i / (N - 1)) * 2 - 1;
        const v = (j / (N - 1)) * 2 - 1;
        const hx = u * 1.1;
        const hy = wave(u, v, t * 0.8);
        const hz = v * 1.1;

        // how near the cursor (or the band) is to its place on the sheet
        let near = 0;
        if (time >= free[k]) {
          project(hx, hy, hz);
          const d = Math.hypot(P[0] - mx, P[1] - my);
          if (d < radius) {
            near = 1 - d / radius;
            near = near * near * (3 - 2 * near);
          }
          if (band >= 0) {
            const e = (P[0] - (cx - S / 2) + P[1] - (cy - S / 2)) / (2 * S) - band;
            let b = e > 0 ? 1 - e / GLINT_LEAD : 1 + e / GLINT_TAIL;
            if (b > 0) {
              b = b * b * (3 - 2 * b);
              if (b > near) near = b;
            }
          }
        }
        // how much it is wanted back: fully until it first comes loose, then that much
        const f = time < free[k] ? 1 : near;
        let p = pull[k];
        // with reduced motion a dot jumps between its two spots instead of flying
        if (reduceMotion) p = f;
        else p = f > p ? p + (f - p) * rise : Math.max(f, p * fall);
        pull[k] = p;
        const h = Math.max(heat[k] * cool, near);
        heat[k] = h;

        const loose = 1 - smooth(p);
        const w = k * 3;
        project(
          hx + (out[w] + 0.07 * Math.sin(t * 0.45 + wob[w])) * loose,
          hy + (out[w + 1] + 0.07 * Math.sin(t * 0.38 + wob[w + 1])) * loose,
          hz + (out[w + 2] + 0.07 * Math.sin(t * 0.52 + wob[w + 2])) * loose
        );
        const q = pts[k];
        q[0] = P[0];
        q[1] = P[1];
        q[2] = P[2];
        q[3] = p;
        q[4] = h;
      }
    }
    pts.sort((a, b) => a[2] - b[2]);

    for (let n = 0; n < count; n++) {
      const q = pts[n];
      // loose dots fade out before the canvas's edge, so none is seen cut off by it
      const edge = Math.max(Math.abs(q[0] - cx) / cx, Math.abs(q[1] - cy) / cy);
      if (edge >= 1) continue;
      const p = q[3];
      const e = smooth(p);
      const g = Math.min(1, Math.max(0, (q[2] + 1.3) / 2.6));
      const lo = LOOSE[0] + (FULL[0] - LOOSE[0]) * e;
      const hi = LOOSE[1] + (FULL[1] - LOOSE[1]) * e;
      const m = (lo + (hi - lo) * g) * 255;
      let r = m, gr = m, b = m;
      const lit = q[4];
      if (lit > 0.01) {
        const [cr, cg, cb] = hsl(190 + 200 * g + t * 6, 0.85, 0.3 + 0.3 * g);
        r += (cr - r) * lit;
        gr += (cg - gr) * lit;
        b += (cb - b) * lit;
      }
      if (edge > 0.8) {
        const fade = (edge - 0.8) / 0.2;
        r += (PAPER[0] - r) * fade;
        gr += (PAPER[1] - gr) * fade;
        b += (PAPER[2] - b) * fade;
      }
      const sz = cell * (0.45 + 0.6 * g) * (0.7 + 0.3 * e) * (1 + 0.3 * lit);
      ctx.fillStyle = `rgb(${r | 0},${gr | 0},${b | 0})`;
      ctx.fillRect(q[0] - sz / 2, q[1] - sz / 2, sz, sz);
    }
  };

  const frame = (now) => {
    if (!running) return;
    paint(now);
    raf = requestAnimationFrame(frame);
  };
  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting && !running) {
        running = true;
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!e.isIntersecting) {
        running = false;
        cancelAnimationFrame(raf);
      }
    })
  ).observe(canvas);
})();
