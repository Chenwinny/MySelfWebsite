(function () {
  "use strict";

  // Restrained Apple-style reveal: fade + slight rise, once, ease-out.
  // Content is fully visible without JS (the .js gate lives in CSS) and
  // under prefers-reduced-motion.

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var items = document.querySelectorAll(".reveal");

  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("in"); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  items.forEach(function (el) { io.observe(el); });
})();
