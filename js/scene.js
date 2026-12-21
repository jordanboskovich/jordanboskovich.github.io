/* Project page header: the painted still shows first; this page's ambient
   loop fades in over it once it can play. Nothing loads under
   prefers-reduced-motion or Save-Data. The loop pauses while the tab is
   hidden or the frame is off screen, and whenever the visitor presses Pause
   on the frame (remembered for the rest of the visit). The loop starts
   muted, as browsers require; a Sound control beside Pause turns its audio
   on, and the choice is shared with the home page's SOUND switch for the
   rest of the visit. On the kanban frame (odl) a task header's status track
   follows the loop: To do, In progress, then Done with a small burst. */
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

  // Sound: a twin of the Pause control, so each frame styles it as part of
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
      // remembered "on" but still silenced by the browser: this press lets
      // the sound in instead of switching it off
      soundOn = soundOn && video.muted ? true : !soundOn;
      soundBtn.setAttribute("aria-pressed", String(soundOn));
      try { sessionStorage.setItem(SOUND_KEY, soundOn ? "on" : "off"); } catch (e) {}
      video.muted = !soundOn;
      // sound on while paused: start the loop again so there is something to hear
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
      if (held) taskStatic();
    });
  }

  // ---------- odl: the task header follows the loop ----------
  // To do for the first third, In progress until near the end, then Done:
  // the checkbox fills and a few dots burst (once per pass). Read from
  // currentTime every frame, so each loop resyncs by itself; a wrap back to
  // the start resets it. Paused or reduced motion: the static Done state
  // the markup starts in, with no burst.
  var task = frame.querySelector(".task-head");
  var taskRaf = 0;
  function taskSet(step, burst) {
    if (task.getAttribute("data-step") !== step) task.setAttribute("data-step", step);
    if (burst) {
      task.classList.remove("is-burst");
      void task.offsetWidth; // restart the animation
      task.classList.add("is-burst");
    } else if (step !== "done") {
      task.classList.remove("is-burst");
    }
  }
  function taskStatic() {
    if (!task) return;
    cancelAnimationFrame(taskRaf);
    taskRaf = 0;
    task.classList.remove("is-live", "is-burst");
    task.setAttribute("data-step", "done");
  }
  function taskTick() {
    taskRaf = 0;
    if (video.paused || held || reduce.matches) return;
    var d = video.duration, t = video.currentTime;
    if (d > 0) {
      var step = t < d / 3 ? "todo" : t < d * 0.84 ? "doing" : "done";
      var was = task.getAttribute("data-step");
      taskSet(step, step === "done" && was !== "done");
    }
    taskRaf = requestAnimationFrame(taskTick);
  }
  if (task) {
    video.addEventListener("playing", function () {
      if (held || reduce.matches) return;
      // (re)starting: jump straight to the step for this moment, no burst
      task.classList.add("is-live");
      task.classList.remove("is-burst");
      var d = video.duration, t = video.currentTime;
      task.setAttribute("data-step", !(d > 0) || t < d / 3 ? "todo" : t < d * 0.84 ? "doing" : "done");
      if (!taskRaf) taskRaf = requestAnimationFrame(taskTick);
    });
    // a pause the visitor asked for shows Done; an off-screen or hidden-tab
    // pause just freezes where it was
    video.addEventListener("pause", function () {
      cancelAnimationFrame(taskRaf);
      taskRaf = 0;
      if (held) taskStatic();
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
      taskStatic();
    }
  });
})();
