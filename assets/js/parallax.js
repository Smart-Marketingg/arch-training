/* ARCH Training: gentle parallax on the full-bleed background photos (page heroes and closing CTAs).
   The photo drifts a little slower than the page. Off for prefers-reduced-motion. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce && reduce.matches) return;
  if (!("IntersectionObserver" in window)) return;

  var figures = [].slice.call(document.querySelectorAll("section > .media--fill"));
  var items = [];
  figures.forEach(function (fig) {
    var media = fig.querySelector(":scope > img, :scope > video");
    if (media) items.push({ section: fig.parentElement, fig: fig, media: media, on: false });
  });
  if (!items.length) return;

  var STRENGTH = 0.12; // share of the section height the photo can travel
  var ticking = false;

  function update() {
    ticking = false;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    items.forEach(function (it) {
      if (!it.on) return;
      var r = it.section.getBoundingClientRect();
      // -1 when the section sits just below the viewport, 0 when centred, 1 just above it
      var p = (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2);
      if (p < -1) p = -1; else if (p > 1) p = 1;
      it.media.style.setProperty("--py", (p * r.height * STRENGTH / 2).toFixed(1) + "px");
    });
  }

  function queue() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      items.forEach(function (it) { if (it.section === e.target) it.on = e.isIntersecting; });
    });
    queue();
  }, { rootMargin: "15% 0px 15% 0px" });

  items.forEach(function (it) {
    it.fig.classList.add("is-parallax");
    io.observe(it.section);
  });
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  queue();
})();
