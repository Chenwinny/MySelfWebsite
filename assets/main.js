/* chenwinny v5 — banner fit, the 3D helix engine (scroll + direct drag),
   section reveals. */
(function () {
  "use strict";

  /* ---------------- Banner: fit AUTOMATION to the black band ---------------- */
  var bannerType = document.querySelector(".banner-type");
  var fitLine = document.querySelector(".banner-line--fit");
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
      el.style.transform =
        "rotateY(" + (i * geo.step) + "deg)" +
        " translateZ(" + geo.r + "px)" +
        " translateY(" + ((MID - i) * geo.rise) + "px)";
    });
    if (scene) scene.style.perspective = geo.persp + "px";
  }

  function pickGeo() {
    geo = window.innerWidth <= 720 ? GEO_MOBILE : GEO;
  }

  /* ---------------- Helix state ----------------
     One rendered value: progress = clamp(scrollProgress + dragDelta).
     Scroll through the pinned section is the base driver; a direct drag
     adds dragDelta on top, with momentum and a snap to the nearest card. */
  var progress = 0;
  var lastRendered = -1;
  var frontIndex = -1;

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
      var op = ((0.30 + 0.70 * Math.pow(dn, 1.15)) * fy).toFixed(3);
      var fl = d > 0.92 ? "none" : "blur(" + ((1 - dn) * 2.2).toFixed(2) + "px)";
      faceEls[i][0].style.opacity = op;
      faceEls[i][1].style.opacity = op;
      faceEls[i][0].style.filter = fl;
      faceEls[i][1].style.filter = fl;
      el.style.zIndex = String(Math.round(d * 100) + 100);
      var isFront = Math.abs(phi) < geo.step / 2;
      el.classList.toggle("is-front", isFront);
      el.style.pointerEvents = isFront ? "auto" : "none";
      el.tabIndex = isFront ? 0 : -1;
      el.setAttribute("aria-hidden", isFront ? "false" : "true");
    }
    frontIndex = Math.round(t * (N - 1));
  }

  function scrollProgress() {
    var rect = pin.getBoundingClientRect();
    var total = pin.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    var p = -rect.top / total;
    return Math.min(1, Math.max(0, p));
  }

  function effProgress() {
    var p = scrollProgress() + dragDelta;
    return Math.min(1, Math.max(0, p));
  }

  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

  /* Snap dragDelta so the effective progress lands exactly on card idx. */
  function startSnap(idx) {
    idx = Math.max(0, Math.min(N - 1, idx));
    var to = idx / (N - 1) - scrollProgress();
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
      var p = scrollProgress() + dragDelta;
      if (p <= 0 || p >= 1) velocity = 0;
      if (Math.abs(velocity) < 0.07) {
        velocity = 0;
        startSnap(Math.round(effProgress() * (N - 1)));
      }
    }
    var p2 = effProgress();
    if (Math.abs(p2 - lastRendered) > 0.00005) {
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
      // QA hook: jump the scroll position so screenshots can frame any card.
      document.documentElement.style.scrollBehavior = "auto";
      var t = Math.min(1, Math.max(0, parseFloat(qaT) || 0));
      requestAnimationFrame(function () {
        var total = pin.offsetHeight - window.innerHeight;
        var pinTop = pin.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, pinTop + t * total);
        progress = t;
        render(t);
        lastRendered = t;
      });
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
