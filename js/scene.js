/* Project page header: the painted still shows first; this page's ambient
   loop fades in over it once it can play. Nothing loads under
   prefers-reduced-motion or Save-Data. The loop pauses while the tab is
   hidden or the frame is off screen. */
(function () {
  "use strict";

  var video = document.querySelector(".scene-frame video[data-src]");
  if (!video) return;
  var frame = video.closest(".scene-frame");

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var conn = navigator.connection;
  if (reduce.matches || (conn && conn.saveData)) return;

  var visible = true;

  function shouldPlay() {
    return visible && !document.hidden && !reduce.matches;
  }
  function sync() {
    if (shouldPlay()) {
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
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
    }
  });
})();
