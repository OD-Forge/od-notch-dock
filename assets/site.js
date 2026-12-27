/* OD Notch & Dock site: language, splash, page transition and scroll animations. No dependencies. */
(function () {
  "use strict";
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var page = d.getAttribute("data-page");
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var LANGS = window.OND_LANGS || [{ c: "en", n: "English", e: "English", t: "en-US" }];
  var I18N = function () { return window.OND_I18N || {}; };
  var lang = "en";
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ================= i18n ================= */
  function loadLang(code) {
    return new Promise(function (resolve) {
      if (I18N()[code]) return resolve(true);
      var src = "assets/i18n/" + code + ".js";
      var s = $$("script").filter(function (x) { return x.getAttribute("src") === src; })[0];
      if (!s) { s = document.createElement("script"); s.src = src; document.head.appendChild(s); }
      var done = function () { resolve(!!I18N()[code]); };
      s.addEventListener("load", done); s.addEventListener("error", done);
      // the tag may already have run between our check and the listeners
      setTimeout(function () { if (I18N()[code]) resolve(true); }, 0);
      setTimeout(done, 4000);
    });
  }
  function t(key) {
    var all = I18N(), cur = all[lang] || {}, en = all.en || {};
    return cur[key] != null ? cur[key] : en[key] != null ? en[key] : null;
  }
  function langInfo(code) { return LANGS.filter(function (l) { return l.c === code; })[0] || LANGS[0]; }

  function applyStrings() {
    var info = langInfo(lang);
    d.lang = info.t; d.dir = info.rtl ? "rtl" : "ltr";
    $$("[data-i18n]").forEach(function (el) {
      var v = t(el.getAttribute("data-i18n"));
      if (v == null) return;
      if (el.tagName === "TITLE") document.title = v; else el.textContent = v;
    });
    $$("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var i = pair.indexOf(":"), v = t(pair.slice(i + 1));
        if (v != null) el.setAttribute(pair.slice(0, i), v);
      });
    });
    splitStatement();
    var pill = $("#ppName"); if (pill && ppCurrent) pill.textContent = ppCurrent.querySelector("h2").textContent;
    if (picker) picker.guncelle(lang);
  }

  /* ================= language picker ================= */
  /* shared component (dil-secici.js): panel, light sweep and blur-in */
  var picker = window.DilSecici.kur({
    yer: $(".ls"),
    yukle: function (code, ok, fail) { loadLang(code).then(function (got) { got ? ok() : fail(); }); },
    uygula: function (code) {
      try { localStorage.setItem("ond-lang", code); } catch (e) {}
      dropLangParam(); lang = code; applyStrings();
    },
    acilinca: function () { closeMenu(); }
  });
  function dropLangParam() {
    try {
      var url = new URL(location.href);
      if (url.searchParams.has("lang")) { url.searchParams.delete("lang"); history.replaceState(null, "", url.pathname + url.search + url.hash); }
    } catch (e) {}
  }

  /* ================= nav ================= */
  var burger = $("#burger");
  function closeMenu() { d.classList.remove("menu-open"); if (burger) burger.setAttribute("aria-expanded", "false"); }
  if (burger) {
    burger.addEventListener("click", function () {
      var open = !d.classList.contains("menu-open");
      d.classList.toggle("menu-open", open); burger.setAttribute("aria-expanded", String(open));
    });
    $$("#mmenu a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }
  var navLinks = $$("#navLinks a"), navInd = $("#navInd");
  function moveInd(a) {
    if (!navInd) return;
    if (!a) { navInd.style.opacity = "0"; return; }
    var box = a.parentNode.getBoundingClientRect(), r = a.getBoundingClientRect();
    navInd.style.width = (r.width - 28) + "px";
    navInd.style.transform = "translateX(" + (r.left - box.left + 14) + "px)";
    navInd.style.opacity = "1";
  }
  var activeLink = null;
  navLinks.forEach(function (a) {
    a.addEventListener("mouseenter", function () { moveInd(a); });
    a.addEventListener("mouseleave", function () { moveInd(activeLink); });
  });
  if (page === "index" && "IntersectionObserver" in window) {
    var secIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        activeLink = navLinks.filter(function (a) { return a.getAttribute("href") === "#" + id; })[0] || null;
        navLinks.forEach(function (a) { a.classList.toggle("active", a === activeLink); });
        moveInd(activeLink);
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["top", "how", "features", "pricing", "privacy", "offline", "roadmap", "faq", "download"].forEach(function (id) { var el = document.getElementById(id); if (el) secIO.observe(el); });
  }

  /* ================= scroll-driven bits ================= */
  var progress = $("#progress");
  var statement = $("#statement"), words = [];
  function splitStatement() {
    if (!statement) return;
    var text = t("statement") || statement.textContent;
    statement.textContent = "";
    words = text.split(/(\s+)/).map(function (w) {
      if (/^\s+$/.test(w)) { statement.appendChild(document.createTextNode(w)); return null; }
      var s = document.createElement("span"); s.className = "w"; s.textContent = w; statement.appendChild(s); return s;
    }).filter(Boolean);
    onScroll();
  }
  var how = $("#how"), steps = $$("#steps .step"), scenes = $$(".how .scene"), howIdx = -1;
  var tl = $("#timeline"), tlFill = $("#tlFill"), tlItems = $$("#timeline .tl-item");
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = scrollY, vh = innerHeight, max = d.scrollHeight - vh;
    d.classList.toggle("scrolled", y > 20);
    if (progress) progress.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
    if (statement && words.length) {
      var r = statement.getBoundingClientRect();
      var p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      var n = reduced ? words.length : Math.round(p * words.length);
      words.forEach(function (w, i) { w.classList.toggle("on", i < n); });
    }
    if (how && steps.length) {
      var hr = how.getBoundingClientRect();
      var hp = clamp(-hr.top / Math.max(1, hr.height - vh), 0, 0.9999);
      var idx = Math.floor(hp * 3), local = hp * 3 - idx;
      if (idx !== howIdx) {
        howIdx = idx;
        steps.forEach(function (s, i) { s.classList.toggle("on", i === idx); });
        scenes.forEach(function (s, i) { s.classList.toggle("on", i === idx); });
      }
      steps.forEach(function (s, i) { var b = s.querySelector(".bar"); b.style.transform = "scaleX(" + (i < idx ? 1 : i === idx ? local : 0) + ")"; });
    }
    if (tl && tlFill) {
      var tr = tl.getBoundingClientRect();
      var tp = reduced ? 1 : clamp((vh * 0.6 - tr.top) / tr.height, 0, 1);
      tlFill.style.transform = "scaleY(" + tp + ")";
      tlItems.forEach(function (it) { it.classList.toggle("lit", it.offsetTop <= tp * tr.height + 4); });
    }
    if (ppSecs.length) spy();
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  steps.forEach(function (s, i) {
    s.addEventListener("click", function () {
      var top = how.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (how.offsetHeight - innerHeight) * ((i + 0.4) / 3), behavior: reduced ? "auto" : "smooth" });
    });
  });

  /* ================= reveals ================= */
  var revealIO = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      revealIO.unobserve(en.target);
      if (en.target.classList.contains("stats-row")) countUp(en.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }) : null;
  function startReveals() {
    d.classList.add("ready");
    var els = $$(".rv, .rl, .rimg, .shield");
    if (!revealIO) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    els.forEach(function (e) { revealIO.observe(e); });
  }
  function countUp(row) {
    $$("[data-count]", row).forEach(function (b) {
      var to = +b.getAttribute("data-count");
      if (reduced || to === 0) { b.textContent = to; return; }
      var t0 = performance.now(), dur = 1200;
      (function tick(now) {
        var k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        b.textContent = Math.round(to * e);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }

  /* ================= cards: tilt + spotlight ================= */
  if (finePointer && !reduced) {
    $$(".card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--mx", (x * 100) + "%"); c.style.setProperty("--my", (y * 100) + "%");
        c.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * 4) + "deg) rotateY(" + ((x - 0.5) * 5) + "deg) translateY(-2px)";
      });
      c.addEventListener("pointerleave", function () { c.style.transform = ""; });
    });
  }

  /* ================= hero: real screenshots in turn ================= */
  var hs = $("#hshot");
  if (hs) {
    var hsImgs = $$(".hs-frame img", hs), hsDots = $$("#hsDots button"), hsNow = 0, hsPaused = false, hsSeen = true;
    var hsGo = function (i) {
      hsNow = (i + hsImgs.length) % hsImgs.length;
      hsImgs.forEach(function (x, k) { x.classList.toggle("on", k === hsNow); });
      hsDots.forEach(function (x, k) { x.classList.toggle("on", k === hsNow); });
    };
    hsDots.forEach(function (b, i) { b.addEventListener("click", function () { hsGo(i); hsPaused = true; }); });
    if (!reduced) {
      if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { hsSeen = en[en.length - 1].isIntersecting; }).observe(hs);
      setInterval(function () { if (!hsPaused && hsSeen && !document.hidden) hsGo(hsNow + 1); }, 4500);
    }
  }

  /* ================= screenshot gallery ================= */
  var gal = $("#gal");
  if (gal) {
    var figs = $$("figure", gal), galTh = $("#galTh"), ths = $$("button", galTh), galNow = 0;
    var galGo = function (i) {
      galNow = (i + figs.length) % figs.length;
      figs.forEach(function (x, k) { x.classList.toggle("on", k === galNow); });
      ths.forEach(function (x, k) { x.classList.toggle("on", k === galNow); x.setAttribute("aria-pressed", String(k === galNow)); });
      var t = ths[galNow], a = t.getBoundingClientRect(), b = galTh.getBoundingClientRect();
      galTh.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: reduced ? "auto" : "smooth" });
    };
    ths.forEach(function (b, i) { b.addEventListener("click", function () { galGo(i); }); });
    $(".gal-nav.prev", gal).addEventListener("click", function () { galGo(galNow - 1); });
    $(".gal-nav.next", gal).addEventListener("click", function () { galGo(galNow + 1); });
    var galX = null, galMain = $(".gal-main", gal);
    galMain.addEventListener("touchstart", function (e) { galX = e.touches[0].clientX; }, { passive: true });
    galMain.addEventListener("touchend", function (e) {
      if (galX === null) return;
      var dx = e.changedTouches[0].clientX - galX; galX = null;
      if (Math.abs(dx) > 40) galGo(galNow + (dx < 0 ? 1 : -1));
    });
  }

  /* ================= themes: try one on the little desktop ================= */
  var thStage = $("#thStage"), thGrid = $("#thGrid");
  if (thStage) {
    var thBtns = $$("#thList .th-b"), thWalls = $$(".th-walls button"), thNow = 0, wallNow = 0, thTimer = 0, thSeen = false, thTouched = false;
    /* the Adaptive theme follows the selected wallpaper: surface 1, surface 2, accent, light? */
    var ADAPT = [["#0b1030e0", "#1a1244e0", "#8fa8ff", 0], ["#06231fe0", "#0a2c33e0", "#7ce6c4", 0], ["#24102ee0", "#3a1a2ce0", "#ff8fb0", 0]];
    var paintTheme = function () {
      var b = thBtns[thNow], s = thStage.style, light = b.getAttribute("data-light") === "1";
      var v = ["--ta", "--tb", "--tc", "--tr"].map(function (k) { return b.style.getPropertyValue(k).trim(); });
      if (b.getAttribute("data-t") === "adaptive") { var a = ADAPT[wallNow]; v[0] = a[0]; v[1] = a[1]; v[2] = a[2]; light = !!a[3]; }
      s.setProperty("--ta", v[0]); s.setProperty("--tb", v[1]); s.setProperty("--tc", v[2]); s.setProperty("--tr", v[3]);
      thStage.classList.toggle("light", light);
      thStage.setAttribute("data-tex", b.getAttribute("data-tex"));
      thStage.setAttribute("data-wall", wallNow);
    };
    var mark = function (list, i) { list.forEach(function (x, k) { x.classList.toggle("on", k === i); x.setAttribute("aria-pressed", String(k === i)); }); };
    var setTheme = function (i) { thNow = i; mark(thBtns, i); paintTheme(); };
    var setWall = function (i) { wallNow = i; mark(thWalls, i); paintTheme(); };
    var stopTour = function () { thTouched = true; clearInterval(thTimer); };
    thBtns.forEach(function (b, i) { b.addEventListener("click", function () { stopTour(); setTheme(i); }); });
    thWalls.forEach(function (b, i) { b.addEventListener("click", function () { stopTour(); setWall(i); }); });
    /* until the visitor touches the section, a few themes are shown in turn */
    ["pointerdown", "pointerover", "focusin"].forEach(function (ev) { thGrid.addEventListener(ev, stopTour); });
    if (!reduced && "IntersectionObserver" in window) {
      var tour = ["glass", "aurora", "sakura", "retro", "galaxy", "mint", "carbon", "marble"], tourAt = 0;
      new IntersectionObserver(function (en) {
        thSeen = en[en.length - 1].isIntersecting; clearInterval(thTimer);
        if (thSeen && !thTouched) thTimer = setInterval(function () {
          if (document.hidden) return;
          tourAt = (tourAt + 1) % tour.length;
          setTheme(thBtns.map(function (b) { return b.getAttribute("data-t"); }).indexOf(tour[tourAt]));
        }, 2600);
      }, { threshold: 0.5 }).observe(thStage);
    }
    paintTheme();
  }

  /* ================= privacy page: scroll-spy + pill ================= */
  var ppSecs = $$(".pp-sec"), toc = $$("#toc a"), ppCurrent = null;
  function spy() {
    var line = innerHeight * 0.3, curSec = ppSecs[0];
    ppSecs.forEach(function (s) { if (s.getBoundingClientRect().top <= line) curSec = s; });
    if (curSec !== ppCurrent) {
      ppCurrent = curSec;
      toc.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + curSec.id); });
      var name = $("#ppName"); if (name) name.textContent = curSec.querySelector("h2").textContent;
    }
    var art = ppSecs[0].parentNode.getBoundingClientRect();
    var p = clamp((line - art.top) / art.height, 0, 1);
    var ringEl = $("#ppRing"); if (ringEl) ringEl.style.strokeDashoffset = String(100 - p * 100);
  }
  function goSec(delta) {
    var i = ppSecs.indexOf(ppCurrent) + delta;
    if (ppSecs[i]) ppSecs[i].scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }
  if ($("#ppPrev")) { $("#ppPrev").addEventListener("click", function () { goSec(-1); }); $("#ppNext").addEventListener("click", function () { goSec(1); }); }

  /* ================= disabled store buttons ================= */
  $$('[aria-disabled="true"]').forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); });
  });

  /* ================= page transition ================= */
  var pt = $("#pt");
  function arrive() {
    if (!pt) return;
    if (d.classList.contains("pt-arrive")) {
      pt.classList.add("show");
      d.classList.remove("pt-arrive");
      requestAnimationFrame(function () { requestAnimationFrame(function () { pt.classList.add("hide"); pt.classList.remove("show"); }); });
    }
  }
  $$("a[data-pt], a[href$='.html'], a[href*='.html#']").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank") return;
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return;
      e.preventDefault();
      try { sessionStorage.setItem("ond-pt", "1"); } catch (x) {}
      if (reduced || !pt) { location.href = url.href; return; }
      pt.classList.remove("hide"); pt.classList.add("show");
      setTimeout(function () { location.href = url.href; }, 430);
    });
  });
  addEventListener("pageshow", function (e) { if (e.persisted && pt) { pt.classList.remove("show"); } });

  /* ================= splash ================= */
  function finishBoot() {
    document.dispatchEvent(new Event("ond:splashdone"));
    startReveals();
    onScroll();
  }
  /* the opening screen itself is acilis.js; the page intro waits for it */
  function runSplash() {
    if (!window.OND_SPLASH) arrive();
    window.__splashDone.then(finishBoot);
  }

  /* ================= start ================= */
  var first = window.OND_LANG || "en";
  loadLang(first).then(function (got) {
    dropLangParam(); lang = got ? first : "en"; applyStrings();
    d.classList.remove("pre-i18n");
    runSplash();
  });
})();
