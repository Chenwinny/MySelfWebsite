(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var docEl = document.documentElement;

  /* ------------------------------------------------------------------
     Reveal: fade + slight rise, once (v3 behaviour, kept).
     ------------------------------------------------------------------ */
  var revealItems = document.querySelectorAll(".reveal");
  function showAllReveals() {
    revealItems.forEach(function (el) { el.classList.add("in"); });
  }
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    showAllReveals();
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealItems.forEach(function (el) { io.observe(el); });
  }

  if (reduceMotion.matches) {
    // Static mode: stacked spreads, no pin, no push-pull, no parallax.
    docEl.classList.add("static-book");
    return;
  }

  /* ------------------------------------------------------------------
     Service data (copy identical to the v3 tiles / fallback spreads).
     ------------------------------------------------------------------ */
  var SERVICES = [
    {
      name: "Excel Automation",
      title: "Messy spreadsheet in.<br>Clean report out.",
      sub: "You send the file you rebuild by hand every week. You get back a clean report with live formulas, charts and totals — and the Python script that rebuilds it in minutes.",
      price: "From $10",
      url: "https://www.fiverr.com/zwinchen/automate-your-excel-and-data-tasks-with-python-scripts",
      img: "assets/img/excel-cover-v2.png",
      alt: "Excel automation: messy spreadsheet in, clean report out, $1,922.03"
    },
    {
      name: "Web Scraping",
      title: "Any website in.<br>Clean data out.",
      sub: "You send the website. You get its prices, products, listings and contacts as a clean CSV and Excel file, duplicates removed — and the scraper, yours to run again.",
      price: "From $30",
      url: "https://www.fiverr.com/zwinchen/scrape-website-data-and-deliver-clean-csv-or-excel-files",
      img: "assets/img/scraping-cover-v2.png",
      alt: "Web scraping: any website in, clean data out, 80 books and £2,856.67 catalogued"
    },
    {
      name: "Blog Deployment",
      title: "Your own blog.<br>On your own server.",
      sub: "You bring a VPS. You get your blog live on it — WordPress or Halo, HTTPS on, server hardened — with the admin account and a written guide handed over to you.",
      price: "From $80",
      url: "https://www.fiverr.com/zwinchen/set-up-your-personal-blog-on-your-vps-with-wordpress-or-halo-and-https",
      img: "assets/img/blog-cover.png",
      alt: "A finished personal blog running on its owner's own server"
    },
    {
      name: "Presentation Design",
      title: "A deck that<br>looks funded.",
      sub: "You send an outline, notes or rough slides. You get a designed deck as a fully editable PowerPoint file, plus a PDF ready to send to investors.",
      price: "From $15",
      url: "https://www.fiverr.com/zwinchen/design-professional-powerpoint-slides-and-pitch-decks",
      img: "assets/img/ppt-cover.png",
      alt: "A fanned set of designed pitch deck slides"
    }
  ];

  /* Asymmetric turn curve (MOTION-STUDY item 2): a real page lifts
     slowly, falls quicker, touches down softly. One solver shared by
     the GSAP tween and the vanilla rAF tween. cubic-bezier(0.55, 0.06, 0.35, 1). */
  function cubicBezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      var t = x, i, err, d;
      for (i = 0; i < 5; i++) {
        err = sx(t) - x;
        if (Math.abs(err) < 1e-4) return sy(t);
        d = dx(t);
        if (Math.abs(d) < 1e-4) break;
        t -= err / d;
      }
      var lo = 0, hi = 1;
      t = x;
      while (hi - lo > 1e-4) {
        if (sx(t) < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  var turnEase = cubicBezier(0.55, 0.06, 0.35, 1);

  function textPageHTML(i) {
    var s = SERVICES[i];
    return '<div class="page-text shade-r">' +
      '<p class="page-eyebrow">' + s.name + '</p>' +
      '<h3 class="page-title">' + s.title + '</h3>' +
      '<p class="page-sub">' + s.sub + '</p>' +
      '<div class="page-foot">' +
        '<p class="page-meta"><span class="price">' + s.price + '</span>' +
        '<a class="link-chevron page-link" href="' + s.url + '" target="_blank" rel="noopener">Learn more</a></p>' +
        '<p class="page-folio">' + (i + 1) + ' / 4</p>' +
      '</div></div>';
  }
  function imgPageHTML(i, shadeClass) {
    var s = SERVICES[i];
    // The cover is a mounted plate on the paper (see .page-img in the
    // stylesheet): shown whole, captioned like a plate in a book.
    return '<div class="page-img">' +
      '<div class="plate"><img src="' + s.img + '" alt="' + s.alt + '"></div>' +
      '<p class="plate-cap">Plate 0' + (i + 1) + ' — ' + s.name + '</p>' +
      '<div class="img-shade ' + shadeClass + '"></div></div>';
  }
  // Face shading overlays: a dark wash (peaks mid-turn) + a moving light band.
  function addFaceFX(faceEl) {
    var bend = document.createElement("div");
    bend.className = "face-bend";
    var shade = document.createElement("div");
    shade.className = "face-shade";
    faceEl.appendChild(bend);
    faceEl.appendChild(shade);
    return { bend: bend, shade: shade };
  }

  /* ------------------------------------------------------------------
     The book.
     One continuous position `pos` drives everything:
       spread mode: pos 0..3, each unit = one spread turn
       single mode: pos 0..7, pages alternate text / image
     render(pos) is deterministic, so GSAP scrub, GSAP tweens and the
     vanilla rAF tween all share it.
     ------------------------------------------------------------------ */
  var bookEl = document.getElementById("book");
  var baseLeft = document.getElementById("baseLeft");
  var baseRight = document.getElementById("baseRight");
  var leafEl = document.getElementById("leaf");
  var leafFront = document.getElementById("leafFront");
  var leafBack = document.getElementById("leafBack");
  var castRight = document.getElementById("castRight");
  var castLeft = document.getElementById("castLeft");
  var prevBtn = document.getElementById("bookPrev");
  var nextBtn = document.getElementById("bookNext");
  var dotsWrap = document.getElementById("bookDots");
  var countEl = document.getElementById("bookCur");

  if (!bookEl || !baseLeft || !leafEl) return;

  var frontFX = addFaceFX(leafFront);
  var backFX = addFaceFX(leafBack);

  var mobileQuery = window.matchMedia("(max-width: 700px)");
  var state = {
    mode: mobileQuery.matches ? "single" : "spread",
    pos: 0,
    max: mobileQuery.matches ? 7 : 3
  };

  // Flattened page list for single mode: [text0, img0, text1, img1, ...]
  function singlePageHTML(p) {
    var svc = Math.floor(p / 2);
    return (p % 2 === 0) ? textPageHTML(svc) : imgPageHTML(svc, "img-shade--l");
  }

  var cache = { baseL: null, baseR: null, leafF: null, leafB: null, single: null };
  function setHTML(el, key, cacheKey, html) {
    if (cache[cacheKey] !== key) {
      cache[cacheKey] = key;
      el.innerHTML = html;
    }
  }

  var dotEls = [];
  SERVICES.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "book-dot";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", s.name);
    b.title = s.name;
    b.addEventListener("click", function () { goToSpread(i); });
    dotsWrap.appendChild(b);
    dotEls.push(b);
  });

  function currentSpread() {
    return state.mode === "single"
      ? Math.min(3, Math.floor(Math.round(state.pos) / 2))
      : Math.round(state.pos);
  }

  function render(pos) {
    state.pos = pos;
    var k = Math.floor(pos);
    var f = pos - k;
    // Settle snap: scrubbed drivers rarely land on exact integers
    // (a third of the pin range is a repeating decimal), so within
    // 0.2% of a rest point the spread counts as settled — that is
    // what lets the landing cascade, rock and bloom fire at all.
    if (f > 0.998 && k < state.max) { k += 1; f = 0; pos = k; state.pos = pos; }
    else if (f < 0.002) { f = 0; }
    if (pos >= state.max) { k = state.max; f = 0; }
    var turning = f > 0.0001;
    bookEl.classList.toggle("turning", turning);

    if (state.mode === "spread") {
      if (!turning) {
        setHTML(baseLeft, "t" + k, "baseL", textPageHTML(k));
        setHTML(baseRight, "i" + k, "baseR", imgPageHTML(k, "img-shade--l"));
        leafEl.style.visibility = "hidden";
        castRight.style.opacity = "0";
        castLeft.style.opacity = "0";
      } else {
        // Underneath: current text stays left, NEXT image revealed right.
        setHTML(baseLeft, "t" + k, "baseL", textPageHTML(k));
        setHTML(baseRight, "i" + (k + 1), "baseR", imgPageHTML(k + 1, "img-shade--l"));
        // Leaf: front = current image, back = next text.
        setHTML(leafFront, "i" + k, "leafF", imgPageHTML(k, "img-shade--l"));
        setHTML(leafBack, "t" + (k + 1), "leafB", textPageHTML(k + 1));
        leafEl.style.visibility = "visible";
        leafEl.style.transform = "rotateY(" + (-180 * f) + "deg)";
        var shadeAmt = Math.sin(Math.PI * f);
        frontFX.shade.style.opacity = (shadeAmt * 0.30).toFixed(3);
        backFX.shade.style.opacity = (shadeAmt * 0.24).toFixed(3);
        frontFX.bend.style.opacity = (shadeAmt * 0.55).toFixed(3);
        backFX.bend.style.opacity = (shadeAmt * 0.45).toFixed(3);
        frontFX.bend.style.transform = "translateX(" + ((f - 0.5) * 46) + "%)";
        backFX.bend.style.transform = "translateX(" + ((0.5 - f) * 46) + "%)";
        castRight.style.opacity = (shadeAmt * 0.55).toFixed(3);
        var late = Math.max(0, (f - 0.35) / 0.65);
        castLeft.style.opacity = (Math.sin(Math.PI * Math.min(1, late)) * 0.4).toFixed(3);
      }
    } else {
      // Single-page mode: flip around the centre axis.
      if (!turning) {
        setHTML(baseLeft, "p" + k, "baseL", singlePageHTML(k));
        leafEl.style.visibility = "hidden";
      } else {
        setHTML(baseLeft, "p" + (k + 1), "baseL", singlePageHTML(k + 1));
        setHTML(leafFront, "p" + k, "leafF", singlePageHTML(k));
        setHTML(leafBack, "p" + (k + 1), "leafB", singlePageHTML(k + 1));
        leafEl.style.visibility = "visible";
        leafEl.style.transform = "rotateY(" + (-180 * f) + "deg)";
        var sh = Math.sin(Math.PI * f);
        frontFX.shade.style.opacity = (sh * 0.30).toFixed(3);
        backFX.shade.style.opacity = (sh * 0.24).toFixed(3);
        frontFX.bend.style.opacity = (sh * 0.55).toFixed(3);
        backFX.bend.style.opacity = (sh * 0.45).toFixed(3);
        frontFX.bend.style.transform = "translateX(" + ((f - 0.5) * 46) + "%)";
        backFX.bend.style.transform = "translateX(" + ((0.5 - f) * 46) + "%)";
      }
    }

    var spread = currentSpread();
    countEl.textContent = "0" + (spread + 1);
    dotEls.forEach(function (d, i) {
      d.classList.toggle("active", i === spread);
    });
    prevBtn.disabled = state.pos <= 0.001;
    nextBtn.disabled = state.pos >= state.max - 0.001;

    // Landing (study items 1, 3, 4): a new settled spread plays its
    // content cascade and rocks the book; mid-turn, any pending
    // shadow bloom is cancelled.
    if (!turning) {
      if (spread !== lastSettled) {
        var isFirst = lastSettled === -1;
        lastTurnForward = isFirst || spread > lastSettled;
        lastSettled = spread;
        playLanding(isFirst);
      }
    } else {
      bloomStart = 0;
    }
  }

  /* ------------------------------------------------------------------
     Liveliness engine (MOTION-STUDY items 1, 3, 6): one rAF loop owns
     the book's own transform — cursor tilt (lerped, fine pointers only)
     plus a spring "rock" when a page lands — and the cast-shadow bloom
     that decays after touchdown. Runs only while it has work: the
     pointer is on the stage, a spring is unsettled, or a bloom is live.
     ------------------------------------------------------------------ */
  var stageEl = document.getElementById("bookStage");
  var lastSettled = -1;
  var lastTurnForward = true;
  var rock = 0, rockV = 0;
  var tiltX = 0, tiltY = 0, tiltTX = 0, tiltTY = 0;
  var bloomStart = 0, bloomEl = null;
  var pointerOnStage = false;
  var fxRunning = false, fxLast = 0;

  function playLanding(first) {
    [baseLeft, baseRight].forEach(function (el) {
      el.classList.remove("landed");
      void el.offsetWidth; // restart the cascade
      el.classList.add("landed");
    });
    if (first) return;
    rockV += 9; // the book absorbs the page: one soft overshoot, then rest
    bloomEl = lastTurnForward ? castLeft : castRight;
    bloomStart = performance.now();
    startFXLoop();
  }

  function startFXLoop() {
    if (fxRunning) return;
    fxRunning = true;
    fxLast = 0;
    bookEl.style.willChange = "transform";
    requestAnimationFrame(fxFrame);
  }

  function fxFrame(ts) {
    var dt = fxLast ? Math.min(0.05, (ts - fxLast) / 1000) : 0.016;
    fxLast = ts;
    // Rock spring: stiffness 150, damping 13 (ratio ~0.53, one overshoot).
    rockV += (-150 * rock - 13 * rockV) * dt;
    rock += rockV * dt;
    var k = Math.min(1, dt * 7);
    tiltX += (tiltTX - tiltX) * k;
    tiltY += (tiltTY - tiltY) * k;
    bookEl.style.transform =
      "rotateX(" + (tiltX + rock * 0.55).toFixed(3) + "deg)" +
      " rotateY(" + tiltY.toFixed(3) + "deg)" +
      " translateY(" + (rock * 2.2).toFixed(2) + "px)";
    if (bloomStart && bloomEl) {
      var bt = (ts - bloomStart) / 480;
      if (bt >= 1) {
        bloomEl.style.opacity = "0";
        bloomStart = 0;
      } else {
        bloomEl.style.opacity = (Math.sin(bt * Math.PI) * 0.20 * (1 - bt * 0.35)).toFixed(3);
      }
    }
    var settled =
      Math.abs(rock) < 0.0005 && Math.abs(rockV) < 0.0005 &&
      Math.abs(tiltX) < 0.005 && Math.abs(tiltY) < 0.005 &&
      Math.abs(tiltTX) < 0.005 && Math.abs(tiltTY) < 0.005 && !bloomStart;
    if (settled && !pointerOnStage) {
      fxRunning = false;
      return;
    }
    requestAnimationFrame(fxFrame);
  }

  if (stageEl && window.matchMedia("(pointer: fine)").matches) {
    stageEl.addEventListener("pointerenter", function () {
      pointerOnStage = true;
      startFXLoop();
    });
    stageEl.addEventListener("pointermove", function (e) {
      if (state.mode !== "spread") return;
      var r = bookEl.getBoundingClientRect();
      if (!r.width) return;
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      tiltTY = Math.max(-1, Math.min(1, dx)) * 3.2;
      tiltTX = Math.max(-1, Math.min(1, -dy)) * 2.2;
      startFXLoop();
    });
    stageEl.addEventListener("pointerleave", function () {
      pointerOnStage = false;
      tiltTX = 0;
      tiltTY = 0;
    });
  }
  if (stageEl && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        stageEl.classList.toggle("book-live", en.isIntersecting);
        if (en.isIntersecting) startFXLoop();
      });
    }, { threshold: 0.05 }).observe(stageEl);
  }

  /* ---------- Navigation between pages ---------- */
  var hasGsap = typeof window.gsap !== "undefined";
  var stTween = null; // ScrollTrigger tween, when active

  function vanillaTweenTo(target) {
    var from = state.pos;
    var start = null;
    var dur = 850 * Math.max(0.4, Math.abs(target - from));
    if (window.__bookTween) cancelAnimationFrame(window.__bookTween);
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      render(from + (target - from) * turnEase(t));
      if (t < 1) window.__bookTween = requestAnimationFrame(step);
    }
    window.__bookTween = requestAnimationFrame(step);
  }

  function tweenTo(target) {
    target = Math.max(0, Math.min(state.max, target));
    if (stTween && stTween.scrollTrigger && stTween.scrollTrigger.isActive !== undefined) {
      // Scroll-driven: move the scroll position, scrub follows.
      var st = stTween.scrollTrigger;
      var y = st.start + (st.end - st.start) * (target / state.max);
      window.scrollTo({ top: y, behavior: "smooth" });
      return;
    }
    if (hasGsap) {
      window.gsap.killTweensOf(state);
      window.gsap.to(state, {
        pos: target,
        duration: 0.9 * Math.max(0.4, Math.abs(target - state.pos)),
        ease: turnEase,
        onUpdate: function () { render(state.pos); }
      });
    } else {
      vanillaTweenTo(target);
    }
  }

  function goToSpread(i) {
    tweenTo(state.mode === "single" ? i * 2 : i);
  }
  function stepBy(d) {
    tweenTo(Math.round(state.pos) + d);
  }

  nextBtn.addEventListener("click", function () { stepBy(1); });
  prevBtn.addEventListener("click", function () { stepBy(-1); });
  document.getElementById("edgeNext").addEventListener("click", function () { stepBy(1); });
  document.getElementById("edgePrev").addEventListener("click", function () { stepBy(-1); });
  bookEl.setAttribute("tabindex", "0");
  bookEl.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { stepBy(1); e.preventDefault(); }
    if (e.key === "ArrowLeft") { stepBy(-1); e.preventDefault(); }
  });

  function applyMode() {
    state.mode = mobileQuery.matches ? "single" : "spread";
    state.max = mobileQuery.matches ? 7 : 3;
    bookEl.classList.toggle("single", state.mode === "single");
    // Keep the same service in view across a mode switch.
    var spread = currentSpread();
    state.pos = state.mode === "single" ? spread * 2 : spread;
    cache.baseL = cache.baseR = cache.leafF = cache.leafB = null;
    render(state.pos);
  }
  applyMode();
  if (mobileQuery.addEventListener) {
    mobileQuery.addEventListener("change", function () {
      applyMode();
      setupScrollTrigger();
    });
  }

  /* ---------- ScrollTrigger: pinned, scrubbed page turns ---------- */
  function setupScrollTrigger() {
    if (stTween) {
      if (stTween.scrollTrigger) stTween.scrollTrigger.kill();
      stTween.kill();
      stTween = null;
    }
    if (!hasGsap || typeof window.ScrollTrigger === "undefined") return;
    window.gsap.registerPlugin(window.ScrollTrigger);
    var turns = state.max;
    stTween = window.gsap.to(state, {
      pos: turns,
      ease: "none",
      onUpdate: function () { render(state.pos); },
      scrollTrigger: {
        trigger: "#bookPinwrap",
        start: "top top",
        end: function () {
          return "+=" + Math.round(turns * window.innerHeight * (state.mode === "single" ? 0.5 : 1.0));
        },
        pin: true,
        scrub: 0.5,
        anticipatePin: 1,
        invalidateOnRefresh: true
      }
    });
  }
  setupScrollTrigger();

  /* ------------------------------------------------------------------
     Push-pull stacking + hero parallax, one rAF-throttled scroll loop.
     Pairs: [section being covered, section sliding over it].
     The book section itself is never transformed (it hosts the pin);
     it slides over the sticky hero, and stats slides over it.
     ------------------------------------------------------------------ */
  var heroEl = document.querySelector(".hero");
  var bookSection = document.querySelector(".book-section");
  var statsEl = document.querySelector(".stats");
  var processEl = document.querySelector(".process");
  var aboutEl = document.querySelector(".about");
  var contactEl = document.querySelector(".contact");
  var footerEl = document.querySelector(".footer");
  var ppSections = [heroEl, statsEl, processEl, aboutEl, contactEl].filter(Boolean);
  var pairs = [
    [heroEl, bookSection],
    [statsEl, processEl],
    [processEl, aboutEl],
    [aboutEl, contactEl],
    [contactEl, footerEl]
  ].filter(function (p) { return p[0] && p[1]; });
  // Content that settles as its section is covered (study item 9):
  // pair[2] = the covered section's .pp-inner wrappers.
  pairs.forEach(function (pair) {
    pair.push(pair[0].querySelectorAll(".pp-inner"));
  });

  docEl.classList.add("pp-on");
  function layoutPP() {
    var vh = window.innerHeight;
    ppSections.forEach(function (el, i) {
      el.style.top = Math.min(0, vh - el.offsetHeight) + "px";
      el.style.zIndex = String(10 + i * 10);
    });
  }
  layoutPP();
  window.addEventListener("resize", layoutPP);

  var parallaxImg = document.querySelector(".parallax-img");
  var parallaxFrame = document.querySelector(".parallax-frame");
  var ticking = false;

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  function onScrollFrame() {
    ticking = false;
    var vh = window.innerHeight;
    pairs.forEach(function (pair) {
      var target = pair[0], coverer = pair[1];
      var rect = coverer.getBoundingClientRect();
      var p = clamp01((vh - rect.top) / vh);
      // The covered section's response is eased (study item 9): it
      // reacts promptly as the next slab arrives, then settles gently.
      var pe = 1 - Math.pow(1 - p, 3);
      target.style.transform = pe > 0 ? "scale(" + (1 - 0.06 * pe).toFixed(4) + ")" : "";
      target.style.filter = pe > 0 ? "brightness(" + (1 - 0.28 * pe).toFixed(4) + ")" : "";
      target.style.borderRadius = pe > 0 ? (28 * pe).toFixed(1) + "px" : "";
      if (pair[2]) {
        pair[2].forEach(function (el) {
          // `translate` (not `transform`) so it composes with the
          // reveal transforms instead of fighting them.
          el.style.translate = pe > 0 ? "0 " + (-10 * pe).toFixed(1) + "px" : "";
          if (el.hasAttribute("data-pp-dim")) {
            el.style.opacity = pe > 0 ? (1 - 0.12 * pe).toFixed(3) : "";
          }
        });
      }
      coverer.style.boxShadow = p > 0 && p < 1
        ? "0 -20px 60px rgba(0,0,0," + (0.20 * p).toFixed(3) + ")"
        : "";
    });
    if (parallaxImg && parallaxFrame) {
      var fr = parallaxFrame.getBoundingClientRect();
      if (fr.bottom > 0 && fr.top < vh) {
        var prog = (fr.top + fr.height / 2 - vh / 2) / vh;
        parallaxImg.style.transform = "scale(1.12) translateY(" + (prog * -20).toFixed(1) + "px)";
      }
    }
  }
  function requestFrame() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollFrame);
    }
  }
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  onScrollFrame();
})();
