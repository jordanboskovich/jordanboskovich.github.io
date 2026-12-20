/* Operator ID badge on a retractable reel.
   - Nothing happens on hover (CSS shows a grab cursor).
   - Press and drag: the badge follows the pointer with a little lag and
     tilts toward the motion. Pointer capture, so mouse, touch and pen all
     work; touch-action is off only on the badge, so the page still
     scrolls everywhere else.
   - Release: it springs back to rest with a small wobble (settles in
     under a second) while the reel reels the cable back in.
   - The cable is an SVG path from the reel to the badge's clip, redrawn
     every frame: slightly slack at rest, taut once pulled past its slack.
     On phones the reel is below the clip, so the cable is routed up the
     badge's side and over to the clip instead.
   - At rest it hangs slanted by --rest-tilt (CSS), as if set down that way.
   - A mouse passing over it gives a small swing in the direction of travel,
     so it reads as movable (not under reduced motion).
   - Reduced motion: no tilt or wobble; a quick ease back.
   - First visit of a session: one small sway on the reel (not under
     reduced motion). */
(() => {
  const operator = document.querySelector(".operator");
  const badge = operator && operator.querySelector(".badge");
  const reel = operator && operator.querySelector(".reel");
  const cable = operator && operator.querySelector(".reel-cable");
  if (!badge || !reel || !cable) return;

  const line = cable.querySelector(".cable-line");
  const shine = cable.querySelector(".cable-shine");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // tuning
  const FOLLOW = 22;          // drag lag: higher follows more tightly (1/s)
  const POS_K = 180;          // release spring stiffness
  const POS_C = 17;           // release damping (underdamped: one small overshoot)
  const ANG_K = 210;          // tilt spring
  const ANG_C = 15;
  const TILT_PER_PX_S = 0.016; // degrees of tilt per px/s of horizontal speed
  const MAX_TILT = 12;
  const SLACK = 1.12;         // rest cable is 12% longer than the straight line
  const EDGE = 6;             // keep the badge this far inside the viewport
  const RING = 15;            // the clip's ring centre, above the badge's top edge
  const NUDGE_SPIN = 20;      // hover nudge: tilt velocity (deg/s)
  const NUDGE_PUSH = 22;      // hover nudge: sideways velocity (px/s)
  // hover nudges use looser springs, so the card swings like it hangs
  // free on the cable (a slow pendulum that dies out over ~1.5s)
  const SOFT_POS_K = 38, SOFT_POS_C = 4.5;
  const SOFT_ANG_K = 26, SOFT_ANG_C = 2.4;
  let soft = false;
  const NUDGE_GAP = 700;      // ms between hover nudges
  let REST = 0;               // rest tilt (deg), from the CSS --rest-tilt
  const readRest = () => {
    REST = parseFloat(getComputedStyle(operator).getPropertyValue("--rest-tilt")) || 0;
  };
  readRest();

  // state: offset from rest (px), velocity, tilt (deg), tilt velocity
  let x = 0, y = 0, vx = 0, vy = 0, a = REST, va = 0;
  let tx = 0, ty = 0;                 // drag target
  let dragging = false, pointerId = null;
  let grabX = 0, grabY = 0, baseX = 0, baseY = 0;
  let bounds = null;                  // allowed offset range for this drag
  let ease = null;                    // reduced-motion ease back
  let raf = 0, last = 0;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // ---- the cable ----------------------------------------------------
  let restLen = 0;
  function anchorPoints() {
    const rx = reel.offsetLeft + reel.offsetWidth / 2;
    const ry = reel.offsetTop + reel.offsetHeight / 2;
    const cx = badge.offsetLeft + badge.offsetWidth / 2 + x;
    const cy = badge.offsetTop - RING + y;
    return [rx, ry, cx, cy];
  }
  function drawCable() {
    const [rx, ry, cx, cy] = anchorPoints();
    const dx = cx - rx, dy = cy - ry;
    const d = Math.hypot(dx, dy) || 1;
    const restD = Math.hypot(
      badge.offsetLeft + badge.offsetWidth / 2 - rx,
      badge.offsetTop - RING - ry
    );
    restLen = restD * SLACK;

    // phones: the reel sits BELOW the clip (the badge rests above the
    // machine). The cable climbs beside the badge and comes over to the
    // clip from above, so it never runs behind the card. Pulled away
    // from rest, it eases toward a straight line.
    const restCy = badge.offsetTop - RING;
    if (ry > restCy + 40) {
      const side = rx < cx ? -1 : 1;
      const hw = badge.offsetWidth / 2;
      const u = clamp(1 - (d - restD) / (0.6 * restD), 0, 1); // 1 = at rest
      const lerp = (p, q) => p + (q - p) * u;
      // straight-line thirds, and the routed control points
      const s1x = rx + dx / 3, s1y = ry + dy / 3;
      const s2x = rx + dx * 2 / 3, s2y = ry + dy * 2 / 3;
      const r1x = rx + side * 6, r1y = cy + (ry - cy) * 0.35;
      const r2x = cx + side * (hw + 26), r2y = cy - 46;
      const f = (v) => v.toFixed(1);
      const path = `M${f(rx)} ${f(ry)} C${f(lerp(s1x, r1x))} ${f(lerp(s1y, r1y))} ` +
        `${f(lerp(s2x, r2x))} ${f(lerp(s2y, r2y))} ${f(cx)} ${f(cy)}`;
      line.setAttribute("d", path);
      shine.setAttribute("d", path);
      return;
    }

    // slack hangs as a gentle sag; once pulled past it the cable runs straight
    const sag = d < restLen ? Math.sqrt(restLen * restLen - d * d) / 2 : 0;
    // bow downward (perpendicular to the cable, on the lower side)
    let nx = -dy / d, ny = dx / d;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const mx = (rx + cx) / 2 + nx * sag;
    const my = (ry + cy) / 2 + ny * sag;
    const path = `M${rx.toFixed(1)} ${ry.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
    line.setAttribute("d", path);
    shine.setAttribute("d", path);
  }

  function apply() {
    badge.style.transform =
      `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${a.toFixed(2)}deg)`;
    drawCable();
  }

  // ---- the loop ------------------------------------------------------
  function start() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000) || 0.016;
    last = now;
    const still = reduce.matches;

    if (dragging) {
      // follow the pointer with a little lag
      const k = 1 - Math.exp(-FOLLOW * dt);
      const nx = x + (tx - x) * k, ny = y + (ty - y) * k;
      vx = (nx - x) / dt; vy = (ny - y) / dt;
      x = nx; y = ny;
    } else if (ease) {
      // reduced motion: a quick ease-out back to rest
      const t = Math.min(1, (now - ease.t0) / ease.ms);
      const e = 1 - Math.pow(1 - t, 3);
      x = ease.x * (1 - e); y = ease.y * (1 - e);
      vx = vy = 0;
      if (t >= 1) ease = null;
    } else {
      // spring back (the reel pulling the cable in)
      const k = soft ? SOFT_POS_K : POS_K, c = soft ? SOFT_POS_C : POS_C;
      vx += (-k * x - c * vx) * dt;
      vy += (-k * y - c * vy) * dt;
      x += vx * dt; y += vy * dt;
    }

    if (still) {
      a = REST; va = 0;
    } else {
      // tilt toward the motion: the bottom of the card trails behind
      const target = soft ? REST : REST + clamp(vx * TILT_PER_PX_S, -MAX_TILT, MAX_TILT);
      const k = soft ? SOFT_ANG_K : ANG_K, c = soft ? SOFT_ANG_C : ANG_C;
      va += (-k * (a - target) - c * va) * dt;
      a += va * dt;
    }

    const settled = !dragging && !ease &&
      Math.abs(x) < 0.4 && Math.abs(y) < 0.4 && Math.abs(vx) < 6 && Math.abs(vy) < 6 &&
      Math.abs(a - REST) < 0.15 && Math.abs(va) < 2;
    if (settled) {
      soft = false;
      x = y = vx = vy = va = 0;
      a = REST;
      apply();
      raf = 0;
      return;
    }
    apply();
    raf = requestAnimationFrame(tick);
  }

  // ---- pointer -------------------------------------------------------
  // a mouse passing over: a small swing in the direction it came from
  let lastNudge = 0, lastPX = null;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") lastPX = e.clientX; }, { passive: true });
  badge.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || dragging || reduce.matches) return;
    const now = performance.now();
    if (now - lastNudge < NUDGE_GAP) return;
    lastNudge = now;
    const r = badge.getBoundingClientRect();
    const from = lastPX != null ? lastPX : e.clientX;
    // entering from the left pushes it right, and vice versa
    const dir = (e.movementX || (r.left + r.width / 2 - from)) >= 0 ? 1 : -1;
    soft = true;
    vx += dir * NUDGE_PUSH;
    va -= dir * NUDGE_SPIN;
    start();
  });

  badge.addEventListener("pointerdown", (e) => {
    if (dragging || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault(); // no text selection or image drag
    dragging = true;
    soft = false;
    pointerId = e.pointerId;
    ease = null;
    badge.setPointerCapture(e.pointerId);
    badge.classList.add("is-dragging");
    document.documentElement.classList.add("badge-grabbing");

    grabX = e.clientX; grabY = e.clientY;
    baseX = x; baseY = y;
    tx = x; ty = y;

    // keep the whole card on screen: the range of offsets that fit
    const r = badge.getBoundingClientRect();
    const restL = r.left - x, restT = r.top - y, w = r.width, h = r.height;
    bounds = {
      minX: EDGE - restL, maxX: innerWidth - EDGE - (restL + w),
      minY: EDGE + RING + 12 - restT, maxY: innerHeight - EDGE - (restT + h),
    };
    start();
  });

  badge.addEventListener("pointermove", (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    tx = clamp(baseX + e.clientX - grabX, bounds.minX, bounds.maxX);
    ty = clamp(baseY + e.clientY - grabY, bounds.minY, bounds.maxY);
  });

  function release(e) {
    if (!dragging || (e && e.pointerId !== pointerId)) return;
    dragging = false;
    pointerId = null;
    badge.classList.remove("is-dragging");
    document.documentElement.classList.remove("badge-grabbing");
    if (reduce.matches) {
      ease = { t0: performance.now(), ms: 220, x, y };
    }
    start();
  }
  badge.addEventListener("pointerup", release);
  badge.addEventListener("pointercancel", release);
  badge.addEventListener("lostpointercapture", release);

  // ---- layout ---------------------------------------------------------
  apply();
  addEventListener("resize", () => { readRest(); if (!raf) { a = REST; apply(); } else drawCable(); });
  addEventListener("load", drawCable);
  if ("ResizeObserver" in window) new ResizeObserver(drawCable).observe(operator);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawCable);

  // one small sway on the reel, once per visit
  let swayed = false;
  try { swayed = sessionStorage.getItem("badge-swayed") === "1"; } catch (_) {}
  if (!swayed && !reduce.matches) {
    try { sessionStorage.setItem("badge-swayed", "1"); } catch (_) {}
    setTimeout(() => { va = 70; start(); }, 450);
  }
})();
