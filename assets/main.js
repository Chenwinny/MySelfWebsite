/* chenwinny v5 — banner fit, the 3D helix engine (direct drag as the
   primary control, plus a SHORT scroll dwell: ~80vh of pinned travel
   swings one card-step, then releases), section reveals. */
(function () {
  "use strict";

  /* ---------------- Banner: fit AUTOMATION to the black band ---------------- */
  var bannerType = document.querySelector(".banner-type");
  var fitLine = document.querySelector(".banner-line--fit .banner-line-in");
  var banner = document.querySelector(".banner");

  function fitBanner() {
    if (!bannerType || !fitLine || !banner) return;
    bannerType.style.fontSize = "100px";
    fitLine.style.display = "inline-block";   // measure the TEXT, not the block
    var w = fitLine.offsetWidth;
    fitLine.style.display = "";
    if (!w) return;
    var style = getComputedStyle(banner);
    var inner = banner.clientWidth
      - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    var size = Math.floor(100 * (inner / w) * 0.985);
    bannerType.style.fontSize = size + "px";
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(fitBanner);
  }
  window.addEventListener("load", fitBanner);
  fitBanner();

  /* ---------------- Helix data ---------------- */
  var CARDS = [
    { n: "01", kind: "SERVICE", meta: "FROM $10",
      title: "Excel Automation",
      context: "Dashboards, reports and formulas that build themselves.",
      tag: "49 rows in, 44 clean out · $1,922.03",
      href: "https://www.fiverr.com/zwinchen/automate-your-excel-and-data-tasks-with-python-scripts" },
    { n: "02", kind: "SERVICE", meta: "FROM $30",
      title: "Web Scraping",
      context: "Any website in, a clean dataset out. CSV and Excel, scraper included.",
      tag: "80 books scraped clean · £2,856.67",
      href: "https://www.fiverr.com/zwinchen/scrape-website-data-and-deliver-clean-csv-or-excel-files" },
    { n: "03", kind: "SERVICE", meta: "FROM $80",
      title: "Blog Deployment",
      context: "Your own blog on your own server. WordPress or Halo, HTTPS, hardened.",
      tag: "Live from day one · No platform fees",
      href: "https://www.fiverr.com/zwinchen/set-up-your-personal-blog-on-your-vps-with-wordpress-or-halo-and-https" },
    { n: "04", kind: "SERVICE", meta: "FROM $15",
      title: "Presentation Design",
      context: "Pitch decks designed from a rough draft. Editable, investor-ready.",
      tag: "From rough draft to investor-ready",
      href: "https://www.fiverr.com/zwinchen/design-professional-powerpoint-slides-and-pitch-decks" },
    { n: "05", kind: "RESOURCE", meta: "GUMROAD",
      title: "Free Template Pack",
      context: "Free Excel & PPT templates and a working CSV cleaner.",
      tag: "Free download",
      href: "https://chenwinny.gumroad.com/l/free-excel-ppt-template-pack" },
    { n: "06", kind: "WORK", meta: "GITHUB",
      title: "Portfolio & Samples",
      context: "Scripts, templates and samples, open on GitHub.",
      tag: "Open samples",
      href: "https://github.com/Chenwinny/chenwinny-portfolio" }
  ];
  var N = CARDS.length;
  var MID = (N - 1) / 2;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pin = document.querySelector(".helix-pin");
  var stage = document.querySelector(".helix-stage");
  var group = document.getElementById("helixGroup");
  var scene = document.querySelector(".helix-scene");
  var arcsSpin = document.querySelector(".helix-arcs-spin");

  /* Geometry — deliberately NOT conservative: a tall rise per card, so
     the chain corkscrews diagonally (upper-right to lower-left) instead
     of sitting in a flat horizontal ring. The step is pushed to 55°:
     measured on screen, beyond ~56° the neighbouring cards wrap so far
     around the cylinder that perspective crushes them into ~40px edge
     slivers (at 64°), while at 55° they stay ~115px wide, hard-angled
     and readable — the boldness comes from the rise and the wrap.
     STEP   angular spacing between cards on the cylinder
     R      cylinder radius (group is pushed back by R, so the front
            card sits in the z=0 plane and the back cards recede)
     RISE   vertical offset per step of the spiral                  */
  var GEO = { step: 55, r: 590, rise: 138, persp: 1180 };
  var GEO_MOBILE = { step: 55, r: 295, rise: 92, persp: 950 };
  var geo = GEO;

  var cardEls = [];
  var faceEls = [];   // per card: [frontFace, backFace]

  function buildCards() {
    CARDS.forEach(function (c) {
      var a = document.createElement("a");
      a.className = "hx-card";
      a.draggable = false;   // no native link drag: the stage drag is ours
      a.href = c.href;
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("aria-label", c.title + " — " + c.tag);
      a.innerHTML =
        '<span class="hx-face hx-face--front">' +
          '<span class="hx-top"><span>' + c.n + " · " + c.kind + "</span><span>" + c.meta + "</span></span>" +
          '<span class="hx-title">' + c.title + "</span>" +
          '<span class="hx-context">' + c.context + "</span>" +
          '<span class="hx-tag">' + c.tag + "</span>" +
        "</span>" +
        '<span class="hx-face hx-face--back" data-n="' + c.n + '" aria-hidden="true"></span>';
      group.appendChild(a);
      cardEls.push(a);
      faceEls.push([a.querySelector(".hx-face--front"), a.querySelector(".hx-face--back")]);
    });
  }

  function placeCards() {
    cardEls.forEach(function (el, i) {
      /* Entrance state (entF): each card starts one step ahead in
         angle and on a 38% wider radius, then settles into its slot
         as its factor eases to 1. entF is null once the intro is done. */
      var e = entF ? entF[i] : 1;
      var ang = i * geo.step + (1 - e) * geo.step;
      var rr = geo.r * (1 + 0.38 * (1 - e));
      el.style.transform =
        "rotateY(" + ang + "deg)" +
        " translateZ(" + rr + "px)" +
        " translateY(" + ((MID - i) * geo.rise) + "px)";
    });
    if (scene) scene.style.perspective = geo.persp + "px";
  }

  function pickGeo() {
    geo = window.innerWidth <= 720 ? GEO_MOBILE : GEO;
  }

  /* ---------------- Helix state ----------------
     One rendered value: progress = clamp(scrollOffset + dragDelta).
     scrollOffset is the SHORT dwell: scrolling through the pin's extra
     ~80vh of travel contributes at most ONE card-step of rotation, then
     the pin releases. A direct drag (momentum + snap) is the primary,
     full-range driver and composes on top of the dwell offset. */
  var progress = 0;
  var lastRendered = -1;
  var frontIndex = -1;

  /* ---------------- Helix entrance ----------------
     One-time sweep the first time the helix scrolls into view: cards
     start one step ahead in angle, on a wider radius, at 15% opacity,
     then settle into place over ~1.05s (0.7s per card, 0.07s stagger,
     easeOutCubic). Never repeats; reduced motion never runs the helix
     engine at all, so the intro is disabled there by construction. */
  var entF = [0, 0, 0, 0, 0, 0];
  var introStart = null;
  var introDone = false;

  function updateIntro(now) {
    if (introDone || introStart === null) return;
    var el = (now - introStart) / 1000;
    var done = true;
    for (var i = 0; i < N; i++) {
      var k = (el - i * 0.07) / 0.7;
      k = Math.min(1, Math.max(0, k));
      if (k < 1) done = false;
      entF[i] = 1 - Math.pow(1 - k, 3);
    }
    placeCards();
    if (done) {
      introDone = true;
      entF = null;
      placeCards();
    }
  }

  var dragDelta = 0;
  var dragging = false;
  var dragMoved = false;
  var dragStartX = 0;
  var dragStartDelta = 0;
  var lastDelta = 0;
  var lastMoveT = 0;
  var velocity = 0;        // progress per second, sampled while dragging
  var snapAnim = null;     // {from, to, start, dur} animating dragDelta
  var suppressClick = false;
  var lastTickT = 0;

  function render(t) {
    var theta = -geo.step * (N - 1) * t;
    var gy = geo.rise * (N - 1) * t - geo.rise * MID;
    group.style.transform =
      "translateY(" + gy + "px) translateZ(" + (-geo.r) + "px) rotateY(" + theta + "deg)";
    if (arcsSpin) {
      arcsSpin.style.transform = "rotate(" + (theta * 0.12) + "deg)";
      arcsSpin.style.transformOrigin = "600px 450px";
    }
    /* With the taller rise, the far end of the chain can wind a full
       turn up and sit near the front angularly but far above the stage.
       Fade cards out by world height so the chain exits the stage
       gracefully instead of showing a clipped, opaque card edge. The
       front card always sits at world height ~0, so it never fades. */
    var fadeStart = Math.min(380, window.innerHeight * 0.42);
    for (var i = 0; i < N; i++) {
      var phi = i * geo.step + theta;
      phi = ((phi + 180) % 360 + 360) % 360 - 180;   // (-180, 180]
      var d = Math.cos(phi * Math.PI / 180);          // 1 front … -1 back
      var dn = (d + 1) / 2;                           // 1 front … 0 back
      var el = cardEls[i];
      var wy = (MID - i) * geo.rise + gy;
      var fy = 1 - Math.max(0, Math.abs(wy) - fadeStart) / 170;
      fy = Math.max(0, Math.min(1, fy));
      /* Depth cues go on the FACES, never the card: opacity/filter on the
         card itself are grouping properties that force transform-style:
         flat and destroy the two-face leaf. */
      /* Cinematic falloff （渐出）: smoothstep over dn with a gentle power,
         so cards materialise out of the white and dissolve back into it.
         Front = 1.0; the far side bottoms out at 0.12, and the plain back
         face gets an extra fade multiplier (×0.55), so the navy backs
         never read as solid grey slabs. Blur (to 4.5px) and a slight
         scale-down (to 0.84) grow with depth to soften distant cards. */
      var sm = dn * dn * (3 - 2 * dn);                    // smoothstep 0…1
      var depth = Math.pow(sm, 1.2);                      // 1 front … 0 back
      var entMul = entF ? (0.15 + 0.85 * entF[i]) : 1;    // entrance fade
      var opF = (0.12 + 0.88 * depth) * fy * entMul;
      var opB = opF * 0.55;
      var blur = Math.pow(1 - dn, 1.6) * 4.5;
      var fl = blur < 0.05 ? "none" : "blur(" + blur.toFixed(2) + "px)";
      var sc = 0.84 + 0.16 * Math.pow(dn, 1.3);
      faceEls[i][0].style.opacity = opF.toFixed(3);
      faceEls[i][1].style.opacity = opB.toFixed(3);
      faceEls[i][0].style.filter = fl;
      faceEls[i][1].style.filter = fl;
      faceEls[i][0].style.transform = "scale(" + sc.toFixed(3) + ")";
      faceEls[i][1].style.transform = "rotateY(180deg) scale(" + sc.toFixed(3) + ")";
      el.style.zIndex = String(Math.round(d * 100) + 100);
      var isFront = Math.abs(phi) < geo.step / 2;
      el.classList.toggle("is-front", isFront);
      el.style.pointerEvents = isFront ? "auto" : "none";
      el.tabIndex = isFront ? 0 : -1;
      el.setAttribute("aria-hidden", isFront ? "false" : "true");
    }
    frontIndex = Math.round(t * (N - 1));
  }

  /* The dwell: one card-step of the full range (55°), earned over the
     pin's extra scroll travel and given back on the way up. */
  var DWELL = 1 / (N - 1);

  function scrollProgress() {
    var rect = pin.getBoundingClientRect();
    var total = pin.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    var p = -rect.top / total;
    return Math.min(1, Math.max(0, p));
  }

  function scrollOffset() { return scrollProgress() * DWELL; }

  function effProgress() {
    return Math.min(1, Math.max(0, scrollOffset() + dragDelta));
  }

  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

  /* Snap dragDelta so the effective progress lands exactly on card idx. */
  function startSnap(idx) {
    idx = Math.max(0, Math.min(N - 1, idx));
    var to = idx / (N - 1) - scrollOffset();
    velocity = 0;
    if (Math.abs(to - dragDelta) < 0.0005) { dragDelta = to; snapAnim = null; return; }
    snapAnim = { from: dragDelta, to: to, start: performance.now(), dur: 430 };
  }

  /* ---------------- Direct drag ----------------
     Horizontal drag rotates the cylinder 1:1: the grabbed surface point
     follows the pointer, so d(theta) = dx / R (arc length at the front
     of the cylinder). Release keeps the sampled velocity as momentum;
     when it decays, the helix snaps softly to the nearest front card. */
  function totalRad() { return (N - 1) * geo.step * Math.PI / 180; }

  function onPointerDown(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Prevent the native drag/selection gesture: without this, pressing
    // on a card (a link) starts an HTML5 drag, the browser fires
    // pointercancel, and the custom drag dies before it moves.
    if (e.cancelable) e.preventDefault();
    dragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartDelta = dragDelta;
    lastDelta = dragDelta;
    lastMoveT = performance.now();
    velocity = 0;
    snapAnim = null;
    stage.classList.add("dragging");
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    var dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 5) dragMoved = true;
    if (!dragMoved) return;
    if (e.cancelable) e.preventDefault();
    dragDelta = dragStartDelta - (dx / geo.r) / totalRad();
    var now = performance.now();
    var dt = (now - lastMoveT) / 1000;
    if (dt > 0.016) {
      var inst = (dragDelta - lastDelta) / dt;
      velocity = velocity * 0.65 + inst * 0.35;
      lastDelta = dragDelta;
      lastMoveT = now;
    }
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove("dragging");
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    if (dragMoved) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 350);
      // A pointer that paused before release carries no momentum.
      if (performance.now() - lastMoveT > 90) velocity = 0;
      velocity = Math.max(-1.8, Math.min(1.8, velocity));
      if (Math.abs(velocity) < 0.07) {
        velocity = 0;
        startSnap(Math.round(effProgress() * (N - 1)));
      }
      // Otherwise tick() runs the momentum, then snaps when it dies.
    } else {
      velocity = 0;
    }
  }

  function tick(now) {
    var dt = Math.min(0.05, lastTickT ? (now - lastTickT) / 1000 : 0.016);
    lastTickT = now;
    if (snapAnim) {
      var k = Math.min(1, (now - snapAnim.start) / snapAnim.dur);
      dragDelta = snapAnim.from + (snapAnim.to - snapAnim.from) * easeOutCubic(k);
      if (k >= 1) snapAnim = null;
    } else if (!dragging && velocity !== 0) {
      dragDelta += velocity * dt;
      velocity *= Math.exp(-2.3 * dt);
      var p = effProgress();
      if (p <= 0 || p >= 1) velocity = 0;
      if (Math.abs(velocity) < 0.07) {
        velocity = 0;
        startSnap(Math.round(effProgress() * (N - 1)));
      }
    }
    updateIntro(now);
    var p2 = effProgress();
    var introRunning = introStart !== null && !introDone;
    if (introRunning || Math.abs(p2 - lastRendered) > 0.00005) {
      progress = p2;
      render(progress);
      lastRendered = progress;
    }
    requestAnimationFrame(tick);
  }

  var qaT = new URLSearchParams(location.search).get("t");

  if (!reduced && pin && group && stage) {
    buildCards();
    pickGeo();
    placeCards();
    document.body.classList.add("helix-on");
    render(0);

    /* Entrance trigger: fire once, the first time the helix is seen. */
    if ("IntersectionObserver" in window) {
      var ioH = new IntersectionObserver(function (entries) {
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].isIntersecting && introStart === null) {
            introStart = performance.now();
            ioH.disconnect();
          }
        }
      }, { threshold: 0.18 });
      ioH.observe(pin);
    } else {
      introStart = performance.now();
    }

    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("dragstart", function (e) { e.preventDefault(); });
    /* A drag that ends on a card must not turn into a link click. */
    stage.addEventListener("click", function (e) {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    }, true);

    /* Invisible accessibility path: arrow keys step the helix. */
    window.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var rect = pin.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      var idx = Math.round(effProgress() * (N - 1));
      startSnap(idx + (e.key === "ArrowRight" ? 1 : -1));
    });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var before = geo;
        pickGeo();
        if (geo !== before) placeCards();
        lastRendered = -1;
        fitBanner();
      }, 120);
    });

    if (qaT !== null) {
      // QA hook: set the drag state directly so screenshots can frame
      // any card. Screenshots frame the pin at its start, where the
      // dwell offset is 0, so effective progress equals t exactly.
      var t = Math.min(1, Math.max(0, parseFloat(qaT) || 0));
      dragDelta = t;
      progress = t;
      render(t);
      lastRendered = t;
    }

    requestAnimationFrame(tick);
  }

  /* ---------------- Section reveals (from v3) ---------------- */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }
})();
