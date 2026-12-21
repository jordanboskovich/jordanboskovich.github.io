/* Clipped photos (.print) on the project pages and About.
   - A mouse passing over one gives it a small swing in the direction of
     travel, like the ID badge on the home page (js/badge.js), but smaller:
     it only turns about its clip or tape and never leaves its place.
   - Not draggable. Mouse only, and nothing under reduced motion.
   - The swing goes into --sway, which css/project.css adds to the print's
     resting --tilt. */
(() => {
  const prints = document.querySelectorAll(".print");
  if (!prints.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // tuning (the badge: spin 20, spring 26, damping 2.4)
  const SPIN = 12;       // swing given by a pass (deg/s)
  const K = 30;          // spring back to rest
  const C = 2.8;         // damping: dies out over a couple of small swings
  const GAP = 700;       // ms between nudges on one print

  // where the mouse was before the current event, for direction of travel
  let lastX = null, lastY = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") { lastX = e.clientX; lastY = e.clientY; }
  }, { passive: true });

  prints.forEach((print) => {
    let a = 0, va = 0, raf = 0, last = 0, lastNudge = -Infinity;

    function tick(now) {
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000) || 0.016;
      last = now;
      va += (-K * a - C * va) * dt;
      a += va * dt;
      if (reduce.matches || (Math.abs(a) < 0.03 && Math.abs(va) < 0.3)) {
        a = va = raf = 0;
        print.style.removeProperty("--sway");
        return;
      }
      print.style.setProperty("--sway", a.toFixed(3) + "deg");
      raf = requestAnimationFrame(tick);
    }

    print.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || reduce.matches) return;
      // the page scrolled, or the print swung, under a mouse that is still
      if (e.clientX === lastX && e.clientY === lastY) return;
      const now = performance.now();
      if (now - lastNudge < GAP) return;
      lastNudge = now;
      const r = print.getBoundingClientRect();
      const from = lastX != null ? lastX : e.clientX;
      // entering from the left swings the bottom right, and vice versa
      const dir = (e.clientX - from || r.left + r.width / 2 - e.clientX) >= 0 ? 1 : -1;
      va -= dir * SPIN;
      if (!raf) { last = now; raf = requestAnimationFrame(tick); }
    });
  });
})();
