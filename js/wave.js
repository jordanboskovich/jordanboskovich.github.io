/* The waving avatar after "Hi, I'm Jordan" (the wave emoji).
   Plays the 5 s wave once, holds the last frame (her rest pose, which is
   also the first frame) for about 4 s, then waves again. Muted, inline.
   Under reduced motion only the poster shows (the video never loads).
   It also rests while the tab is hidden or the headline is off screen. */
(() => {
  const video = document.querySelector(".wave video");
  if (!video) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const HOLD_MS = 4000;
  let holdTimer = 0;
  let onScreen = true;

  const canPlay = () => !reduce.matches && onScreen && !document.hidden;

  const play = () => {
    clearTimeout(holdTimer);
    holdTimer = 0;
    if (!canPlay()) return;
    if (video.ended) video.currentTime = 0;
    const p = video.play();
    if (p) p.catch(() => {}); // autoplay refused: the poster stays
  };

  const stop = () => {
    clearTimeout(holdTimer);
    holdTimer = 0;
    video.pause();
  };

  video.addEventListener("ended", () => {
    holdTimer = setTimeout(() => {
      holdTimer = 0;
      video.currentTime = 0;
      play();
    }, HOLD_MS);
  });

  reduce.addEventListener("change", () => {
    if (reduce.matches) {
      stop();
      video.preload = "none";
      video.load(); // resets to the poster
    } else {
      video.preload = "auto";
      play();
    }
  });

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : play()));

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      onScreen ? play() : stop();
    }).observe(video);
  }

  if (!reduce.matches) {
    video.preload = "auto";
    play();
  }
})();
