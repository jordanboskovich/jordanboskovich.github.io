// Home hero: the claw machine.
// Plays one clip per item (every clip starts and ends on the same rest
// frame), keeps the CRT readout in time with the clip, and drives the
// control panel. Data lives in js/clips.js.

(function () {
  "use strict";

  const GROUPS = window.HERO_GROUPS || [];
  const ORDER = window.HERO_AUTOPLAY || GROUPS.map((g) => g.id);
  const byId = new Map(GROUPS.map((g) => [g.id, g]));

  // Readout timing in seconds into a clip.
  const T = { scan: 4.5, name: 5.6, clear: 7.0, holdFrom: 3.4, holdTo: 7.2 };
  const GAP_AUTO_MS = 900;     // pause on the rest frame between autoplay clips
  const GAP_AFTER_USER_MS = 7000; // longer pause after a visitor's pick, so they can read

  const view = document.querySelector(".view");
  const videos = Array.from(document.querySelectorAll(".clip"));
  const monitor = document.querySelector(".monitor");
  const l1 = document.querySelector(".monitor-l1");
  const l2 = document.querySelector(".monitor-l2");
  const held = document.querySelector(".held-item");
  const list = document.querySelector(".buttons");
  const readoutText = document.querySelector(".readout-text");
  const viewLink = document.querySelector(".view-link");
  const status = document.getElementById("hero-status");
  const autoBtn = document.querySelector(".auto-toggle");
  const autoText = autoBtn && autoBtn.querySelector(".auto-text");
  if (!view || !list || !monitor) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let active = -1;         // index into videos of the visible clip, or -1 for the rest image
  let token = 0;           // bumps on every new pick, so stale callbacks are ignored
  let current = null;      // { group, item, user }
  let autoOn = true;
  let gapTimer = null;
  let fakeTimers = [];
  let raf = 0;
  let videoFailed = false;

  // ---------- panel ----------

  const keys = new Map();
  GROUPS.forEach((group) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key";
    btn.dataset.group = group.id;
    btn.textContent = group.label;
    btn.addEventListener("click", () => {
      btn.classList.add("is-pressing");
      setTimeout(() => btn.classList.remove("is-pressing"), 140);
      pick(group.id, true);
    });
    li.appendChild(btn);
    list.appendChild(li);
    keys.set(group.id, btn);
  });

  function showOnPanel(group, item, user) {
    keys.forEach((btn, id) => {
      if (id === group.id) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
    readoutText.textContent = item.description;
    viewLink.href = group.page;
    viewLink.firstChild.textContent = (group.linkText || "View project") + " ";
    viewLink.setAttribute("aria-label", (group.linkText || "View project") + ": " + group.label);
    viewLink.hidden = false;
    if (held) held.href = group.page;
    if (user && status) status.textContent = group.label + ". " + item.description;
  }

  // ---------- monitor ----------

  let phase = "";
  function setMonitor(next, item) {
    if (next === phase) return;
    phase = next;
    monitor.classList.toggle("is-on", next !== "blank");
    monitor.classList.toggle("is-scanning", next === "scan");
    if (next === "scan") { l1.textContent = "SCANNING..."; l2.textContent = ""; }
    else if (next === "name") { l1.textContent = item.monitor[0] || ""; l2.textContent = item.monitor[1] || ""; }
    else { l1.textContent = ""; l2.textContent = ""; }
    // the screen fits about 10 mono characters; shrink longer lines to fit
    const longest = Math.max(l1.textContent.length, l2.textContent.length);
    monitor.style.setProperty("--fit", longest > 10 ? (10.5 / longest).toFixed(3) : "1");
  }

  function setHeld(on) {
    if (held) held.classList.toggle("is-live", on);
  }

  // ---------- picking an item ----------

  function chooseItem(group) {
    const withClip = group.items.filter((it) => it.src);
    const pool = withClip.length && !reduceMotion.matches && !videoFailed ? withClip : group.items;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function hasClip(id) {
    const g = byId.get(id);
    return !!g && g.items.some((it) => it.src);
  }

  function pick(id, user) {
    const group = byId.get(id);
    if (!group) return;
    token += 1;
    clearTimeout(gapTimer);
    fakeTimers.forEach(clearTimeout);
    fakeTimers = [];

    const item = chooseItem(group);
    current = { group, item, user };
    showOnPanel(group, item, user);
    setHeld(false);
    setMonitor("blank");

    if (reduceMotion.matches) {
      // static: no clip, the name sits on the monitor
      hideVideo();
      setMonitor("name", item);
      return;
    }
    if (item.src && !videoFailed) playClip(item.src, token);
    else fakeReadout(item, token);
  }

  // Groups without a clip yet: the readout runs over the rest image.
  function fakeReadout(item, t) {
    hideVideo();
    const at = (ms, fn) => fakeTimers.push(setTimeout(() => { if (t === token) fn(); }, ms));
    at(500, () => setMonitor("scan", item));
    at(1700, () => setMonitor("name", item));
    at(4600, () => { setMonitor("blank"); clipDone(); });
  }

  // ---------- video (two elements, so the next clip can buffer) ----------

  function hideVideo() {
    stopTicker();
    videos.forEach((v) => { v.pause(); v.classList.remove("is-active"); });
    active = -1;
  }

  function srcOf(v) {
    return v.getAttribute("src") || "";
  }

  function playClip(src, t) {
    // reuse an element that already holds this clip, else load into the hidden one
    let idx = videos.findIndex((v) => srcOf(v) === src && v.readyState >= 2 && v !== videos[active]);
    if (idx === -1) idx = active === 0 ? 1 : 0;
    const v = videos[idx];
    if (srcOf(v) !== src) {
      v.preload = "auto";
      v.setAttribute("src", src);
    }
    try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }

    v.play().then(() => {
      if (t !== token) { v.pause(); return; }
      videos.forEach((o, i) => {
        if (i !== idx) { o.pause(); o.classList.remove("is-active"); }
      });
      v.classList.add("is-active");
      active = idx;
      startTicker(t);
      preloadNext(idx);
    }).catch(() => {
      if (t !== token) return;
      // autoplay blocked or the file failed: fall back to the rest image
      videoFailed = true;
      fakeReadout(current.item, t);
    });
  }

  function preloadNext(playingIdx) {
    const nextId = nextAutoplayId();
    const g = nextId && byId.get(nextId);
    const it = g && g.items.find((x) => x.src);
    const spare = videos[playingIdx === 0 ? 1 : 0];
    if (it && srcOf(spare) !== it.src) {
      spare.preload = "auto";
      spare.setAttribute("src", it.src);
    }
  }

  function startTicker(t) {
    stopTicker();
    const v = videos[active];
    const tick = () => {
      if (t !== token || !v) return;
      const s = v.currentTime;
      if (s >= T.scan && s < T.name) setMonitor("scan", current.item);
      else if (s >= T.name && s < T.clear) setMonitor("name", current.item);
      else setMonitor("blank");
      setHeld(s >= T.holdFrom && s < T.holdTo);
      if (!v.ended) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function stopTicker() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  videos.forEach((v, i) => {
    v.addEventListener("ended", () => {
      if (i !== active) return;
      stopTicker();
      setMonitor("blank");
      setHeld(false);
      clipDone();
    });
  });

  // ---------- autoplay ----------

  function nextAutoplayId() {
    const start = current ? ORDER.indexOf(current.group.id) : -1;
    for (let n = 1; n <= ORDER.length; n++) {
      const id = ORDER[(start + n + ORDER.length) % ORDER.length];
      if (hasClip(id)) return id;
    }
    return null;
  }

  function clipDone() {
    if (!autoOn || reduceMotion.matches || document.hidden) return;
    const wait = current && current.user ? GAP_AFTER_USER_MS : GAP_AUTO_MS;
    const t = token;
    clearTimeout(gapTimer);
    gapTimer = setTimeout(() => {
      if (t !== token) return;
      const id = nextAutoplayId();
      if (id) pick(id, false);
    }, wait);
  }

  function setAuto(on) {
    autoOn = on;
    if (autoBtn) {
      autoBtn.setAttribute("aria-pressed", String(on));
      autoText.textContent = on ? "Auto: on" : "Auto: off";
    }
    if (!on) {
      clearTimeout(gapTimer);
      fakeTimers.forEach(clearTimeout);
      if (active >= 0) videos[active].pause();
      stopTicker();
    } else {
      resume();
    }
  }

  function resume() {
    if (reduceMotion.matches) return;
    const v = videos[active];
    if (v && v.paused && !v.ended && v.currentTime > 0) {
      v.play().then(() => startTicker(token)).catch(() => {});
    } else {
      clipDone();
    }
  }

  if (autoBtn) autoBtn.addEventListener("click", () => setAuto(!autoOn));

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(gapTimer);
      if (active >= 0) videos[active].pause();
      stopTicker();
    } else if (autoOn) {
      resume();
    }
  });

  function applyMotionPreference() {
    if (autoBtn) autoBtn.hidden = reduceMotion.matches;
    if (reduceMotion.matches) {
      token += 1;
      clearTimeout(gapTimer);
      fakeTimers.forEach(clearTimeout);
      hideVideo();
      setHeld(false);
      if (current) setMonitor("name", current.item); else setMonitor("blank");
    } else if (autoOn) {
      if (current) clipDone();
      else {
        const first = ORDER.find(hasClip);
        const firstItem = first && byId.get(first).items.find((x) => x.src);
        if (firstItem && !srcOf(videos[0])) { videos[0].preload = "auto"; videos[0].setAttribute("src", firstItem.src); }
        if (first) gapTimer = setTimeout(() => pick(first, false), 1200);
      }
    }
  }

  reduceMotion.addEventListener("change", applyMotionPreference);
  applyMotionPreference();
})();
