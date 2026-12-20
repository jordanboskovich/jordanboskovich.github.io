/* Project page header: the painted still shows first; this page's ambient
   loop fades in over it once it can play. Nothing loads under
   prefers-reduced-motion or Save-Data. The loop pauses while the tab is
   hidden or the frame is off screen, and whenever the visitor presses Hold
   on the frame (remembered for the rest of the visit). The loop starts
   muted, as browsers require; a Sound control beside Hold turns its audio
   on, and the choice is shared with the home page's SOUND switch for the
   rest of the visit. */
(function () {
  "use strict";

  var video = document.querySelector(".scene-frame video[data-src]");
  if (!video) return;
  var frame = video.closest(".scene-frame");

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var conn = navigator.connection;
  if (reduce.matches || (conn && conn.saveData)) return;

  var visible = true;
  var hold = frame.querySelector(".frame-hold");
  var HOLD_KEY = "scene-hold";
  var held = false;
  try { held = sessionStorage.getItem(HOLD_KEY) === "1"; } catch (e) {}
  var SOUND_KEY = "hero-sound"; // the home page's key: one choice for the visit
  var soundOn = false;
  try { soundOn = sessionStorage.getItem(SOUND_KEY) === "on"; } catch (e) {}
  var soundBtn = null;

  function shouldPlay() {
    return visible && !held && !document.hidden && !reduce.matches;
  }
  function sync() {
    if (shouldPlay()) {
      video.muted = !soundOn;
      var p = video.play();
      if (p && p.catch) p.catch(function () {
        // the browser refused sound before a click or key press: play muted,
        // and the visitor's first press anywhere brings the sound in
        if (!video.muted) {
          video.muted = true;
          video.play().catch(function () {});
          waitForGesture();
        }
      });
    } else {
      video.pause();
    }
  }

  video.muted = true; // muted autoplay is allowed everywhere; set it as a property too for Safari
  video.addEventListener("playing", function () {
    frame.classList.add("is-playing");
  }, { once: true });
  video.addEventListener("canplay", sync, { once: true });
  video.src = video.getAttribute("data-src");
  video.preload = "auto";
  video.load();

  document.addEventListener("visibilitychange", sync);

  // the visible word says what pressing does next: Pause while it runs,
  // Play once it is paused (the accessible name stays "Pause animation",
  // with aria-pressed carrying the state)
  var holdLabel = hold && hold.querySelector(".hold-label");
  function showHold() {
    hold.setAttribute("aria-pressed", String(held));
    if (holdLabel) holdLabel.textContent = held ? "Play" : "Pause";
  }

  function waitForGesture() {
    function unlock(e) {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      // a press on Sound itself is handled by its own click
      if (soundBtn && e && soundBtn.contains(e.target)) return;
      if (soundOn && !video.paused) video.muted = false;
    }
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
  }

  // Sound: a twin of the Hold control, so each frame styles it as part of
  // its object. Pressed = sound on (its LED lights).
  if (hold) {
    soundBtn = hold.cloneNode(true);
    soundBtn.classList.add("frame-sound");
    soundBtn.setAttribute("aria-label", "Sound");
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.querySelector(".hold-label").textContent = "Sound";
    var controls = document.createElement("span");
    controls.className = "frame-controls";
    hold.parentNode.insertBefore(controls, hold);
    controls.appendChild(hold);
    controls.appendChild(soundBtn);
    soundBtn.hidden = false;
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      soundBtn.setAttribute("aria-pressed", String(soundOn));
      try { sessionStorage.setItem(SOUND_KEY, soundOn ? "on" : "off"); } catch (e) {}
      video.muted = !soundOn;
      // sound on while held: start the loop again so there is something to hear
      if (soundOn && held) hold.click();
    });
  }

  if (hold) {
    showHold();
    hold.hidden = false;
    hold.addEventListener("click", function () {
      held = !held;
      showHold();
      try { sessionStorage.setItem(HOLD_KEY, held ? "1" : "0"); } catch (e) {}
      sync();
    });
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (video.readyState >= 3) sync();
    }).observe(frame);
  }

  // switching reduced motion on mid-visit: stop and go back to the still
  reduce.addEventListener("change", function () {
    if (reduce.matches) {
      video.pause();
      frame.classList.remove("is-playing");
      video.muted = true;
      if (hold) hold.hidden = true;
      if (soundBtn) soundBtn.hidden = true;
    }
  });
})();
