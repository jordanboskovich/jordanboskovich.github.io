// Home hero: the machine.
// Plays one clip per item on the machine's screen (every clip starts and
// ends on the same rest frame), keeps the LCD readout in time with the
// clip, and drives the control deck. Data lives in js/clips.js.

(function () {
  "use strict";

  const GROUPS = window.HERO_GROUPS || [];
  const ORDER = window.HERO_AUTOPLAY || GROUPS.map((g) => g.id);
  const byId = new Map(GROUPS.map((g) => [g.id, g]));

  // Readout timing in seconds into a clip.
  // (the item's lines then stay up until the next fetch)
  const T = { scan: 4.5, name: 6.7, holdFrom: 3.4, holdTo: 7.2 };
  // Looping clips run back to back: every clip starts and ends on the same
  // rest frame, so the next one starts this close to the end of the last
  // and the cut is invisible. Their audio crossfades over the same moment.
  const SEAM_S = 0.08;         // start the next clip this long before the end
  const SEAM_FADE = 0.06;      // audio crossfade at the seam (just enough to avoid a click)
  const STATE_KEY = "hero-state"; // LOOP and the last project, for this tab

  const machine = document.querySelector(".machine");
  const videos = Array.from(document.querySelectorAll(".clip"));
  const lcd = document.querySelector(".lcd");
  const stateEl = document.querySelector(".lcd-state");
  const countEl = document.querySelector(".lcd-count");
  const lcdBody = document.querySelector(".lcd-body");
  const nowName = document.getElementById("hero-now-name");
  const nowDesc = document.getElementById("hero-now-desc");
  const held = document.querySelector(".held-item");
  const list = document.querySelector(".buttons");
  const goBtn = document.querySelector(".go");
  const goLabel = goBtn && goBtn.querySelector(".go-label");
  const status = document.getElementById("hero-status");
  const autoBtn = document.getElementById("loop-switch");
  const soundBtn = document.getElementById("sound-switch");
  if (!machine || !list || !lcd || !lcdBody) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let active = -1;         // index into videos of the visible clip, or -1 for the rest image
  let token = 0;           // bumps on every new pick, so stale callbacks are ignored
  let current = null;      // { group, item, user }
  // Save-Data or a 2G connection: no autoplay, so nothing downloads until
  // the visitor presses a button (they can still flip LOOP on)
  const conn = navigator.connection;
  const lowData = !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));
  // Remembered for the tab (sessionStorage): the visitor's own LOOP choice,
  // and the last project shown, so Back from a project page returns them to it.
  const saved = (() => {
    try { return JSON.parse(sessionStorage.getItem(STATE_KEY)) || {}; } catch (e) { return {}; }
  })();
  function saveState(patch) {
    Object.assign(saved, patch);
    try { sessionStorage.setItem(STATE_KEY, JSON.stringify(saved)); } catch (e) { /* storage blocked */ }
  }
  // LOOP set by the visitor wins; otherwise reduced motion and low data start it off
  const autoChosen = typeof saved.auto === "boolean";
  let autoOn = autoChosen ? saved.auto : !reduceMotion.matches && !lowData;
  let gapTimer = null;
  let fakeTimers = [];
  let raf = 0;
  let fakeRunning = false;   // a readout over the still image is in progress
  const failed = new Set();  // clip sources that failed to load, decode, or start in time
  let autoplayBlocked = false; // the browser refused to start a clip without a gesture
  const START_TIMEOUT_MS = 8000; // a clip that has not started by then counts as failed

  // ---------- sound ----------
  // Clips always start muted (browsers block autoplay with sound). Turning
  // sound on routes both video elements through Web Audio gain nodes, so
  // every change fades over ~200 ms (iOS ignores video.volume, so gain
  // nodes are the only fade that works everywhere). The choice persists for
  // the session. Audio can only start after a click or key press on this
  // page, so a remembered "on" waits for the visitor's first interaction.

  const sound = (function () {
    const KEY = "hero-sound";
    const FADE = 0.2;
    let on = false;
    let unlocked = false;   // audio started by a user gesture on this page
    let ctx = null;
    const gains = new Map();

    try { on = sessionStorage.getItem(KEY) === "on"; } catch (e) { /* storage blocked */ }

    function save() {
      try { sessionStorage.setItem(KEY, on ? "on" : "off"); } catch (e) { /* storage blocked */ }
    }

    function audible() { return on && unlocked; }

    // (existing: an AudioContext already known to be running)
    function buildGraph(existing) {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = existing || new AC();
        videos.forEach((v) => {
          const g = ctx.createGain();
          g.gain.value = 0;
          ctx.createMediaElementSource(v).connect(g).connect(ctx.destination);
          gains.set(v, g);
          // the gain node is now the only level control: an element left at
          // volume 0 would feed silence into it
          try { v.volume = 1; } catch (e) { /* read-only on iOS */ }
        });
      } catch (e) { ctx = null; gains.clear(); }
    }

    // ramp one element's level; resolves when the fade is done
    function fade(v, to, dur) {
      const len = dur || FADE;
      return new Promise((done) => {
        const g = gains.get(v);
        if (g && ctx) {
          const now = ctx.currentTime;
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(g.gain.value, now);
          g.gain.linearRampToValueAtTime(to, now + len);
        } else {
          // no Web Audio: step video.volume instead
          const from = v.volume, t0 = performance.now();
          const step = (t) => {
            const k = Math.min(1, (t - t0) / (len * 1000));
            try { v.volume = from + (to - from) * k; } catch (e) { /* read-only on iOS */ }
            if (k < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
        setTimeout(done, len * 1000 + 20);
      });
    }

    // (before the graph exists the clip is muted anyway; video.volume is
    // only the fallback where Web Audio is missing altogether)
    const hasWebAudio = !!(window.AudioContext || window.webkitAudioContext);
    function silence(v) {
      const g = gains.get(v);
      if (g && ctx) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.value = 0; }
      else if (!hasWebAudio) { try { v.volume = 0; } catch (e) { /* iOS */ } }
    }

    // call inside a click or key handler
    function unlock() {
      if (unlocked) return;
      buildGraph();
      if (ctx && ctx.state === "suspended") ctx.resume();
      unlocked = true;
      // let Safari treat both elements as started by the visitor
      if (gains.size) videos.forEach((v) => {
        if (v.paused && srcOf(v) && !v.classList.contains("is-active")) {
          v.muted = false;
          v.play().then(() => { if (!v.classList.contains("is-active")) { v.pause(); v.currentTime = 0; } }).catch(() => {});
        }
      });
    }

    // sound comes on now, mid-clip if one is playing
    function unmuteActive() {
      const v = videos[active];
      if (v && !v.paused) { v.muted = false; fade(v, 1); }
    }

    function armFirstGesture() {
      const go = (e) => {
        // a press on SOUND itself is handled by toggle(), which keeps it on;
        // unlocking here first would make that press switch it off
        if (soundBtn && e && soundBtn.contains(e.target)) return;
        window.removeEventListener("pointerdown", go, true);
        window.removeEventListener("keydown", go, true);
        if (!on || unlocked) return;
        unlock();
        unmuteActive();
      };
      window.addEventListener("pointerdown", go, true);
      window.addEventListener("keydown", go, true);
    }

    function render() {
      if (!soundBtn) return;
      soundBtn.classList.toggle("is-on", on);
      soundBtn.setAttribute("aria-pressed", String(on));
    }

    function toggle() {
      if (on && !unlocked) {
        // "on" was remembered from another page but never started here:
        // this click is the gesture that starts it
        unlock();
      } else {
        on = !on;
        save();
        if (on) unlock();
      }
      render();
      const v = videos[active];
      if (!v) return;
      if (audible()) {
        v.muted = false;
        if (!v.paused) fade(v, 1);
      } else {
        fade(v, 0).then(() => { if (!audible()) v.muted = true; });
      }
    }

    // before a clip starts: silent, unmuted only if sound is on
    function prepare(v) {
      silence(v);
      v.muted = !audible();
      v.dataset.fadedOut = "";
    }

    // (unmutes too: sound may have been allowed while the clip was starting)
    function fadeIn(v, dur) {
      if (!audible()) return;
      v.muted = false;
      fade(v, 1, dur);
    }

    // fade out, then pause (for switches, LOOP off, hidden tab)
    function quietPause(v) {
      if (!audible() || v.muted || v.paused) { v.pause(); return Promise.resolve(); }
      return fade(v, 0).then(() => { if (!v.classList.contains("is-active") || v.dataset.fadedOut === "pause") v.pause(); });
    }

    // the browser refused to play with sound: go muted until the next gesture
    function relock() {
      unlocked = false;
      armFirstGesture();
    }

    // Sound remembered "on" from an earlier page in this tab. Chrome and Edge
    // carry the visitor's click on the previous page over to this one, so
    // audio may already be allowed: a fresh AudioContext that runs says so.
    // Safari and Firefox keep it suspended until a click or key press here.
    function tryResume() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      let probe;
      try { probe = new AC(); } catch (e) { return; }
      const waited = new Promise((done) => setTimeout(done, 300));
      Promise.race([probe.resume().catch(() => {}), waited]).then(() => {
        if (probe.state !== "running" || unlocked || !on) { probe.close().catch(() => {}); return; }
        buildGraph(probe);
        if (ctx !== probe) { probe.close().catch(() => {}); return; }
        unlocked = true;
        unmuteActive();
      });
    }

    if (on) { armFirstGesture(); tryResume(); }

    // Back to a page restored from the browser's cache: the visitor already
    // started audio here, so wake the context if the browser suspended it
    function wake() {
      if (ctx && audible() && ctx.state === "suspended") ctx.resume().catch(() => {});
    }
    render();
    return { toggle, prepare, fadeIn, fade, quietPause, relock, audible, wake };
  })();

  if (soundBtn) soundBtn.addEventListener("click", sound.toggle);

  // ---------- control deck ----------

  const keys = new Map();
  // the deck reads in the order the machine cycles, so the lit LED walks
  // left to right instead of hopping around
  const deckOrder = ORDER.map((id) => byId.get(id)).filter(Boolean)
    .concat(GROUPS.filter((g) => !ORDER.includes(g.id)));
  deckOrder.forEach((group) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "key";
    btn.dataset.group = group.id;
    btn.setAttribute("aria-pressed", "false");

    const led = document.createElement("span");
    led.className = "led";
    led.setAttribute("aria-hidden", "true");
    const housing = document.createElement("span");
    housing.className = "housing";
    housing.setAttribute("aria-hidden", "true");
    const cap = document.createElement("span");
    cap.className = "cap";
    housing.appendChild(cap);
    const name = document.createElement("span");
    name.className = "engrave";
    name.textContent = group.engrave || group.label;
    btn.append(led, housing, name);
    // the engraving is a short name; the full group name stays in the accessible name
    if (group.engrave && group.engrave !== group.label) {
      const full = document.createElement("span");
      full.className = "visually-hidden";
      full.textContent = ": " + group.label;
      btn.appendChild(full);
    }

    btn.addEventListener("click", () => {
      btn.classList.add("is-pressing");
      setTimeout(() => btn.classList.remove("is-pressing"), 160);
      pick(group.id, true);
    });
    li.appendChild(btn);
    list.appendChild(li);
    keys.set(group.id, btn);
  });

  // ---------- LCD entries ----------
  // One entry per item (full group name, then the item's description, with
  // the one-line version for phones), all stacked in one grid cell: the LCD
  // is always as tall as the longest entry, so the deck below never moves.
  const entries = new Map();
  const idleEntry = lcdBody.querySelector('[data-key="idle"]');
  const entryKey = (group, item) => group.id + "/" + item.name;
  deckOrder.forEach((group) => {
    group.items.forEach((item) => {
      const p = document.createElement("p");
      p.className = "lcd-entry";
      p.dataset.group = group.id;  // the name glows in its button's colour
      const name = document.createElement("span");
      name.className = "lcd-name";
      name.textContent = group.label;
      const long = document.createElement("span");
      long.className = "lcd-desc lcd-long";
      long.textContent = item.description;
      const short = document.createElement("span");
      short.className = "lcd-desc lcd-short";
      short.textContent = item.short || item.description;
      p.append(name, long, short);
      lcdBody.appendChild(p);
      entries.set(entryKey(group, item), p);
    });
  });
  let shownEntry = idleEntry;
  function showEntry(el) {
    if (!el || el === shownEntry) return;
    if (shownEntry) shownEntry.classList.remove("is-shown");
    el.classList.add("is-shown");
    shownEntry = el;
  }

  // the LED and the latched cap show which group is playing
  function setPlaying(id) {
    keys.forEach((btn, gid) => btn.setAttribute("aria-pressed", String(gid === id)));
  }

  // VIEW PROJECT and the description follow the group from the first frame
  // of its clip (the link is the group's page, so there is nothing to wait
  // for); the scan only names the item on the LCD
  function showOnDeck(group, item, user) {
    setPlaying(group.id);
    if (held) held.href = group.page;
    showResult(group, item);
    // announce only the visitor's own picks, not every autoplay step
    if (user && status) status.textContent = group.label + ". " + item.description;
  }

  // the LCD is aria-hidden: the hidden "now showing" line (read in place,
  // and the description of VIEW PROJECT) carries its name and description
  function showResult(group, item) {
    if (nowName) nowName.textContent = group.label + " (project " + (deckOrder.indexOf(group) + 1) + " of " + deckOrder.length + ")";
    if (nowDesc) nowDesc.textContent = item.description;
    const text = group.linkText || "View project";
    goLabel.textContent = text;
    goBtn.href = group.page;
    goBtn.removeAttribute("aria-disabled");
    goBtn.setAttribute("aria-label", text + ": " + group.label);
    goBtn.classList.add("is-lit");
  }

  // ---------- LCD readout ----------

  // The LCD always says something. Line 1 is the status (with the project's
  // place on the deck, e.g. 5/6, on the right); below it the project's full
  // name and description, shown from the first frame of its clip. While the
  // clip plays only the status changes:
  //   idle   nothing picked yet: READY / "Choose a project below."
  //   fetch  FETCHING… from the first frame
  //   scan   SCANNING… while the beam sweeps the item
  //   name   FETCHED, kept until the next fetch
  //   hold   autoplay is waiting because the visitor is at the machine
  const STATUS = { fetch: "FETCHING\u2026", scan: "SCANNING\u2026", name: "FETCHED", hold: "PAUSED FOR YOU" };
  let phase = "";
  function setMonitor(next) {
    const item = current && current.item;
    const key = next + ":" + (current ? entryKey(current.group, item) : "");
    if (key === phase) return;
    phase = key;
    lcd.classList.toggle("is-scanning", next === "scan");
    if (next === "idle" || !current) {
      stateEl.textContent = "READY";
      countEl.textContent = "";
      showEntry(idleEntry);
      return;
    }
    stateEl.textContent = STATUS[next] || "";
    countEl.textContent = (deckOrder.indexOf(current.group) + 1) + "/" + deckOrder.length;
    showEntry(entries.get(entryKey(current.group, item)));
  }

  // after a hold, LOOP off or a failed clip: the current project as fetched
  // (its name and description are already up), or READY if there is none
  function restoreReadout() {
    setMonitor(current ? "name" : "idle");
  }

  function setHeld(on) {
    if (held) held.classList.toggle("is-live", on);
  }

  // ---------- picking an item ----------

  // autoplay skips clips that failed; a visitor's press tries them again
  function chooseItem(group, user) {
    const withClip = group.items.filter((it) => it.src && (user || !failed.has(srcFor(it))));
    const pool = withClip.length ? withClip : group.items;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // prefer the WebM copy where the browser is sure it can play VP9 + Opus
  const canWebm = (() => {
    try { return document.createElement("video").canPlayType('video/webm; codecs="vp9, opus"') === "probably"; }
    catch (e) { return false; }
  })();
  function srcFor(item) {
    return item.webm && canWebm ? item.webm : item.src;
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

    // a looping pick plays the item already buffered for it
    const item = !user && queued && queued.id === id ? queued.item : chooseItem(group, user);
    queued = null;
    current = { group, item, user };
    saveState({ group: group.id, item: item.name });
    pendingAdvance = false;
    autoPaused = false;
    fakeRunning = false;
    showOnDeck(group, item, user);
    setHeld(false);
    setMonitor("fetch");

    // (with reduced motion there is no autoplay, but a visitor's own press
    // still plays the clip they asked for)
    const src = item.src && srcFor(item);
    if (src && user) failed.delete(src);
    if (src && (user || (!autoplayBlocked && !failed.has(src)))) playClip(src, token, user, !user && seamless);
    else fakeReadout(item, token);
  }

  // Groups without a clip yet: the readout runs over the rest image.
  function fakeReadout(item, t) {
    hideVideo();
    fakeRunning = true;
    const at = (ms, fn) => fakeTimers.push(setTimeout(() => { if (t === token) fn(); }, ms));
    at(500, () => setMonitor("scan"));
    at(2900, () => setMonitor("name"));
    at(5800, () => { fakeRunning = false; clipDone(); });
  }

  // ---------- video (two elements, so the next clip can buffer) ----------

  function hideVideo() {
    stopTicker();
    videos.forEach((v) => { v.classList.remove("is-active"); sound.quietPause(v); });
    active = -1;
  }

  function pauseActive() {
    const v = videos[active];
    if (!v) return;
    v.dataset.fadedOut = "pause";
    sound.quietPause(v);
  }

  function playActive() {
    const v = videos[active];
    v.dataset.fadedOut = "";
    return v.play().then(() => { sound.fadeIn(v); startTicker(token); });
  }

  function srcOf(v) {
    return v.getAttribute("src") || "";
  }

  function playClip(src, t, user, seam) {
    // reuse an element that already holds this clip, else load into the hidden one
    let idx = videos.findIndex((v) => srcOf(v) === src && v.readyState >= 2 && v !== videos[active]);
    if (idx === -1) idx = active === 0 ? 1 : 0;
    const v = videos[idx];
    if (srcOf(v) !== src) {
      v.preload = "auto";
      v.setAttribute("src", src);
    }
    // (a buffered clip is already at 0; seeking again would only delay it)
    if (v.currentTime !== 0) { try { v.currentTime = 0; } catch (e) { /* not loaded yet */ } }
    sound.prepare(v);

    const start = () => v.play().catch((err) => {
      // refused with sound: play muted and wait for the next click
      if (!v.muted) { v.muted = true; sound.relock(); return v.play(); }
      throw err;
    });

    // a clip that has not started in time (slow network) is abandoned, and
    // its download stopped, so it cannot start later out of sight
    let timer = 0;
    const slow = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Object.assign(new Error("clip start timed out"), { name: "TimeoutError" })), START_TIMEOUT_MS);
    });

    Promise.race([start(), slow]).then(() => {
      clearTimeout(timer);
      if (t !== token) { v.pause(); return; }
      if (user) autoplayBlocked = false;
      const fading = [];
      videos.forEach((o, i) => {
        if (i !== idx) {
          o.classList.remove("is-active");
          // at a seam the old clip is in its last frames: let it fade out quickly and end
          if (seam) fading.push(sound.fade(o, 0, SEAM_FADE).then(() => o.pause()));
          else fading.push(sound.quietPause(o));
        }
      });
      v.classList.add("is-active");
      active = idx;
      clipToken[idx] = t;
      // the machine left the screen (or the tab was hidden) while the clip
      // was starting: hold it on this frame
      if (!shouldPlay()) { pauseActive(); return; }
      sound.fadeIn(v, seam ? SEAM_FADE : undefined);
      startTicker(t);
      // buffer the next clip only once the old one has faded out:
      // swapping its source mid-fade would cut the sound with a pop
      Promise.all(fading).then(() => { if (t === token) preloadNext(idx); });
    }).catch((err) => {
      clearTimeout(timer);
      if (err && err.name === "TimeoutError") unload(v);
      if (t !== token) return;
      // autoplay refused (no gesture yet, Low Power Mode): later autoplay
      // picks use the still image until a press starts a clip. Anything
      // else (missing file, decode error, timeout) only rules out this clip.
      if (err && err.name === "NotAllowedError" && !user) autoplayBlocked = true;
      else failed.add(src);
      fakeReadout(current.item, t);
    });
  }

  function unload(v) {
    v.pause();
    v.removeAttribute("src");
    try { v.load(); } catch (e) { /* ignore */ }
  }

  function preloadNext(playingIdx) {
    if (!autoOn || offstage()) return; // no autoplay (or nobody watching), so nothing to buffer
    const nextId = nextAutoplayId();
    const g = nextId && byId.get(nextId);
    const it = g && chooseItem(g, false);
    queued = it ? { id: nextId, item: it } : null;
    const spare = videos[playingIdx === 0 ? 1 : 0];
    if (it && it.src && srcOf(spare) !== srcFor(it)) {
      spare.preload = "auto";
      spare.setAttribute("src", srcFor(it));
    }
  }

  function startTicker(t) {
    stopTicker();
    const v = videos[active];
    const tick = () => {
      if (t !== token || !v) return;
      const s = v.currentTime;
      if (s < T.scan) setMonitor("fetch");
      else if (s < T.name) setMonitor("scan");
      else setMonitor("name");
      setHeld(s >= T.holdFrom && s < T.holdTo);
      const left = v.duration ? v.duration - s : Infinity;
      // looping: start the next clip in the last frames, so there is no gap
      const nextId = left < 0.5 && canSeam() ? nextAutoplayId() : null;
      if (nextId && left < SEAM_S) {
        v.dataset.fadedOut = "seam";
        seamless = true;
        pick(nextId, false);
        seamless = false;
        return;
      }
      // not looping: fade out just before the end so the stop has no pop
      if (!nextId && left < 0.25 && !v.dataset.fadedOut) {
        v.dataset.fadedOut = "end";
        if (sound.audible()) sound.fade(v, 0);
      }
      if (!v.ended) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function stopTicker() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // which pick each element is playing; a clip that ends after the next one
  // was already started at the seam must not start another
  const clipToken = [0, 0];

  // a seamless start needs LOOP on, the machine in view, and nobody holding
  // (a visitor's own pick flows straight on into the loop too)
  function canSeam() {
    return autoOn && !offstage() && !holding() && !!current && !fakeRunning;
  }

  videos.forEach((v, i) => {
    v.addEventListener("ended", () => {
      if (i !== active || clipToken[i] !== token) return;
      stopTicker();
      setHeld(false);
      // the LED stays on with the readout and VIEW PROJECT until the next fetch
      clipDone();
    });
    // a file that fails mid-play (or while buffering as the next clip)
    v.addEventListener("error", () => {
      const src = srcOf(v);
      if (!src) return;
      failed.add(src);
      if (i !== active) return;
      hideVideo();
      setHeld(false);
      restoreReadout();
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

  function clipDone(wait) {
    if (!autoOn || offstage()) return;
    if (wait === undefined) wait = 0;
    const t = token;
    clearTimeout(gapTimer);
    gapTimer = setTimeout(() => {
      if (t !== token) return;
      if (holding()) {
        // the visitor is at the machine: keep VIEW PROJECT where it is
        pendingAdvance = true;
        if (current) setMonitor("hold");
        return;
      }
      const id = nextAutoplayId();
      if (id) pick(id, false);
    }, wait);
  }

  // A clip in progress plays only while nothing asks it to wait:
  //   offstage    the tab is hidden or the machine is scrolled away
  //   autoPaused  LOOP was switched off mid-clip (a group press clears it)
  let autoPaused = false;
  let queued = null;      // { id, item } buffered for the next looping pick
  let seamless = false;   // the pick in progress starts at a seam
  function shouldPlay() { return !offstage() && !autoPaused; }

  function inProgress() {
    const v = videos[active];
    return !!v && !v.ended && v.currentTime > 0;
  }

  // pause or resume the current clip to match shouldPlay()
  function syncPlayback() {
    if (!inProgress()) return;
    const v = videos[active];
    if (shouldPlay()) {
      if (v.paused || v.dataset.fadedOut === "pause") playActive().catch(() => {});
    } else if (!v.paused) {
      pauseActive();
    }
  }

  // Hold: while keyboard focus is inside the machine, autoplay finishes the
  // current clip but does not start the next one, so VIEW PROJECT does not
  // change under the visitor.
  let holdFocus = false;
  let pendingAdvance = false;
  function holding() { return holdFocus; }
  function releaseHold() {
    if (holding() || !pendingAdvance) return;
    pendingAdvance = false;
    restoreReadout();
    clipDone(0);
  }
  machine.addEventListener("focusin", (e) => {
    // only keyboard focus holds; a mouse click leaves focus on the button
    let kb = false;
    try { kb = e.target.matches(":focus-visible"); } catch (err) { kb = true; }
    holdFocus = kb;
    if (!kb) releaseHold();
  });
  machine.addEventListener("focusout", (e) => {
    if (machine.contains(e.relatedTarget)) return;
    holdFocus = false;
    releaseHold();
  });

  function renderAuto() {
    // the switch is labelled PAUSE, so it reads pressed while autoplay is off
    if (autoBtn) autoBtn.setAttribute("aria-pressed", String(!autoOn));
  }

  // LOOP off stops the cycle and pauses the clip where it is;
  // LOOP on resumes it from that frame
  function setAuto(on) {
    autoOn = on;
    renderAuto();
    if (!on) {
      clearTimeout(gapTimer);
      if (pendingAdvance) { pendingAdvance = false; restoreReadout(); }
      if (inProgress()) { autoPaused = true; syncPlayback(); }
    } else {
      autoPaused = false;
      resume();
    }
  }

  function clipInProgress() {
    const v = videos[active];
    return fakeRunning || (!!v && !v.ended && v.currentTime > 0);
  }

  function resume() {
    if (inProgress()) {
      syncPlayback();   // paused by LOOP or a hidden tab
    } else if (clipInProgress()) {
      // still playing: its "ended" handler starts the next one
    } else if (!current) {
      start();
    } else {
      clipDone();
    }
  }

  // first autoplay pick: straight away, so the LCD names a project at once
  function start() {
    if (offstage()) return; // starts when the machine comes into view
    const first = ORDER.find(hasClip);
    const firstItem = first && byId.get(first).items.find((x) => x.src);
    if (firstItem && !srcOf(videos[0])) { videos[0].preload = "auto"; videos[0].setAttribute("src", srcFor(firstItem)); }
    clearTimeout(gapTimer);
    if (first) gapTimer = setTimeout(() => pick(first, false), 0);
  }

  if (autoBtn) autoBtn.addEventListener("click", () => {
    setAuto(!autoOn);
    saveState({ auto: autoOn });
  });

  // Off stage: the tab is hidden, or the machine is scrolled mostly out of
  // view. Nothing plays or downloads where nobody can see it.
  let inView = (() => {
    const r = machine.getBoundingClientRect();
    const seen = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return r.height > 0 && seen / r.height >= 0.25;
  })();
  function offstage() { return document.hidden || !inView; }

  function onHidden() {
    clearTimeout(gapTimer);
    pauseActive();
    stopTicker();
  }
  function onVisible() {
    // finish a clip the hidden tab paused, unless LOOP paused it
    if (inProgress()) syncPlayback();
    else if (autoOn) resume();
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? onHidden() : inView && onVisible()));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      const now = e.isIntersecting && e.intersectionRatio >= 0.25;
      if (now === inView) return;
      inView = now;
      if (document.hidden) return;
      if (inView) onVisible(); else onHidden();
    }, { threshold: [0, 0.25, 0.5] }).observe(machine);
  }
  // back button from a project page restores this page from the cache
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    sound.wake();
    if (!offstage()) onVisible();
  });

  // Reduced motion: stop, and leave LOOP off. A press on a group button
  // still plays the clip the visitor asked for, and flipping LOOP on is an
  // explicit opt-in to the loop.
  // (a visitor who switched LOOP on themselves keeps it on)
  function applyMotionPreference() {
    if (reduceMotion.matches && !(autoChosen && saved.auto)) {
      token += 1;
      autoOn = false;
      renderAuto();
      clearTimeout(gapTimer);
      fakeTimers.forEach(clearTimeout);
      hideVideo();
      setHeld(false);
      restoreReadout();
    } else if (autoOn) {
      if (current) clipDone();
      else start();
    }
  }

  // Back from a project page (or any return in this tab): show the project
  // the visitor last saw, already scanned, and carry on from there
  function restorePlace() {
    const group = saved.group && byId.get(saved.group);
    if (!group) return;
    const item = group.items.find((it) => it.name === saved.item) || group.items[0];
    current = { group, item, user: true };
    showOnDeck(group, item, false);
    setMonitor("name");
  }

  // ---------- the nameplate slider ----------
  // The plate rides in a recessed track like the PAUSE knob: a mouse passing
  // over it nudges it a few pixels away from the side it came in on, and it
  // drifts to a stop there (no snapping back); it can also be dragged along
  // its track. Purely for fun: its place is kept as a fraction of the track,
  // so a resize never pushes it out.
  (function plateSlider() {
    const slot = document.querySelector(".plate-slot");
    const plate = slot && slot.querySelector(".nameplate");
    if (!slot || !plate) return;
    let frac = 0;
    let drag = null;
    const inset = () => parseFloat(getComputedStyle(slot).paddingLeft) || 0;
    const room = () => Math.max(0, slot.clientWidth - plate.offsetWidth - 2 * inset());
    function place() {
      const r = room();
      plate.style.setProperty("--x", (frac * r).toFixed(1) + "px");
      slot.classList.toggle("can-slide", r > 8);
    }
    const NUDGE = 7;   // px; the track has little spare room
    let lastNudge = 0;
    let driftTimer = 0;
    plate.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || drag || reduceMotion.matches) return;
      const r = room();
      const now = performance.now();
      if (r <= 8 || now - lastNudge < 600) return;
      lastNudge = now;
      const box = plate.getBoundingClientRect();
      const dir = e.clientX < box.left + box.width / 2 ? 1 : -1;  // pushed away from the cursor
      frac = Math.min(1, Math.max(0, frac + (dir * NUDGE) / r));
      plate.classList.add("is-drifting");
      clearTimeout(driftTimer);
      driftTimer = setTimeout(() => plate.classList.remove("is-drifting"), 950);
      place();
    });
    plate.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || room() <= 8) return;
      drag = { x0: e.clientX, f0: frac, id: e.pointerId };
      plate.classList.remove("is-drifting");
      plate.setPointerCapture(e.pointerId);
      slot.classList.add("is-dragging");
      e.preventDefault();
    });
    plate.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const r = room();
      frac = Math.min(1, Math.max(0, drag.f0 + (e.clientX - drag.x0) / r));
      place();
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      slot.classList.remove("is-dragging");
      place();
    };
    plate.addEventListener("pointerup", end);
    plate.addEventListener("pointercancel", end);
    new ResizeObserver(place).observe(slot);
    place();
  })();

  renderAuto();
  setMonitor("idle");
  restorePlace();
  reduceMotion.addEventListener("change", applyMotionPreference);
  applyMotionPreference();
})();
