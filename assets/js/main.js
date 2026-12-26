/* Véla Art House: candle reveal, entrance, film controls, cookies, forms */
(function () {
  "use strict";
  var doc = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var store = {
    get: function (s, k) { try { return window[s].getItem(k); } catch (e) { return null; } },
    set: function (s, k, v) { try { window[s].setItem(k, v); } catch (e) {} }
  };

  /* menu */
  var menu = $(".menu-btn"), nav = $("#nav");
  if (menu) {
    var setMenu = function (open) { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", open); menu.textContent = open ? "Close" : "Menu"; };
    menu.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }

  /* candle reveal */
  var STAY = 1900; // milliseconds in the light before the whole painting is lit
  $$(".reveal").forEach(function (el) {
    var timer = null, idle = null, raf = null, visible = false, used = false;
    var radius = function () { return Math.max(120, el.offsetWidth * 0.3); };
    function light(x, y) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--x", (x - r.left) + "px");
      el.style.setProperty("--y", (y - r.top) + "px");
      el.style.setProperty("--r", radius() + "px");
    }
    function stopDrift() { used = true; if (raf) cancelAnimationFrame(raf); raf = null; }
    function start() { if (!timer) timer = setTimeout(function () { el.classList.add("lit"); }, STAY); }
    function stop() { clearTimeout(timer); timer = null; }
    el.addEventListener("pointerenter", function (e) { stopDrift(); light(e.clientX, e.clientY); start(); });
    el.addEventListener("pointermove", function (e) { stopDrift(); light(e.clientX, e.clientY); start(); });
    el.addEventListener("pointerdown", function (e) { stopDrift(); light(e.clientX, e.clientY); start(); });
    el.addEventListener("pointercancel", stop);
    el.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { stop(); el.style.setProperty("--r", "0px"); } });
    el.addEventListener("touchmove", function (e) { var t = e.touches[0]; light(t.clientX, t.clientY); }, { passive: true });
    el.addEventListener("focus", function () { if (el.matches(":focus-visible")) el.classList.add("lit"); });
    /* a slow wandering light until someone brings their own */
    if (el.hasAttribute("data-drift") && !reduced && "IntersectionObserver" in window) {
      var t0 = 0;
      var step = function (t) {
        if (used || !visible) { raf = null; return; }
        t0 = t0 || t;
        var s = (t - t0) / 1000, w = el.offsetWidth, h = el.offsetHeight;
        el.style.setProperty("--x", (w * (0.5 + 0.34 * Math.sin(s * 0.7))) + "px");
        el.style.setProperty("--y", (h * (0.5 + 0.22 * Math.sin(s * 1.15))) + "px");
        el.style.setProperty("--r", radius() + "px");
        raf = requestAnimationFrame(step);
      };
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible && !raf && !used) raf = requestAnimationFrame(step); }).observe(el);
    }
    if (reduced) el.classList.add("lit");
  });
  $$("[data-lights]").forEach(function (b) {
    b.addEventListener("click", function () {
      var on = b.getAttribute("data-on") !== "1";
      $$(".featured .reveal").forEach(function (r) { r.classList.toggle("lit", on); });
      b.setAttribute("data-on", on ? "1" : "0"); b.textContent = on ? "Dim the room" : "Light the room";
    });
  });

  /* cookie consent. Optional scripts (none today) belong in loadOptional() only. */
  var banner = $(".cookie");
  function loadOptional() {}
  function readConsent() {
    try { var c = JSON.parse(store.get("localStorage", "vela-consent")); if (c && Date.now() - c.when < 15552e6) return c.choice; } catch (e) {}
    return null;
  }
  function showBanner(v) { if (banner) { banner.hidden = !v; document.body.classList.toggle("cookie-open", v); } }
  $$("[data-consent]").forEach(function (b) {
    b.addEventListener("click", function () {
      var choice = b.getAttribute("data-consent");
      store.set("localStorage", "vela-consent", JSON.stringify({ choice: choice, when: Date.now() }));
      showBanner(false); if (choice === "accepted") loadOptional();
    });
  });
  $$("[data-cookie-settings]").forEach(function (b) { b.addEventListener("click", function () { showBanner(true); $("[data-consent]").focus(); }); });
  function afterEntrance() { var c = readConsent(); if (!c) showBanner(true); else if (c === "accepted") loadOptional(); }

  /* entrance, once per visit */
  var entrance = $(".entrance");
  if (entrance && doc.classList.contains("entrance-on")) {
    var enter = $("[data-enter]"), behind = $$("body > header, body > main > :not(.entrance), body > footer");
    behind.forEach(function (n) { n.inert = true; });
    var leave = function () {
      store.set("sessionStorage", "vela-entered", "1");
      behind.forEach(function (n) { n.inert = false; });
      entrance.classList.add("leaving");
      setTimeout(function () { doc.classList.remove("entrance-on"); afterEntrance(); }, reduced ? 0 : 800);
    };
    enter.addEventListener("click", leave);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && doc.classList.contains("entrance-on")) leave(); });
    enter.focus({ preventScroll: true });
  } else afterEntrance();

  /* film */
  var film = $(".film");
  if (film) {
    var video = $("video", film);
    var btn = { play: $('[data-film="play"]', film), sound: $('[data-film="sound"]', film), full: $('[data-film="full"]', film) };
    video.poster = window.matchMedia("(max-aspect-ratio: 4/5)").matches ? video.dataset.posterMobile : video.dataset.poster;
    var srcFor = window.matchMedia("(max-aspect-ratio: 4/5)").matches ? video.dataset.srcMobile : video.dataset.src;
    var userPaused = reduced;
    var sync = function () { var p = video.paused; film.classList.toggle("paused", p); btn.play.setAttribute("aria-label", p ? "Play film" : "Pause film"); };
    var play = function () { if (!video.src) video.src = srcFor; var p = video.play(); if (p) p.catch(sync); };
    video.addEventListener("play", sync); video.addEventListener("pause", sync);
    video.muted = true; sync();
    /* the film waits until the page itself has arrived */
    var begin = function () { if (!reduced && !userPaused) play(); };
    if (document.readyState === "complete") begin(); else window.addEventListener("load", begin);
    btn.play.addEventListener("click", function () {
      if (video.paused) { userPaused = false; play(); }
      else { userPaused = true; video.pause(); }
    });
    var setSound = function (on) {
      btn.sound.setAttribute("aria-pressed", on); btn.sound.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
      video.muted = !on; if (on) { if (!video.src) video.src = srcFor; video.volume = 1; userPaused = false; var p = video.play(); if (p) p.catch(function () { video.muted = true; setSound(false); play(); }); }
    };
    btn.sound.addEventListener("click", function () { setSound(btn.sound.getAttribute("aria-pressed") !== "true"); });
    btn.full.addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (film.requestFullscreen) film.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) video.pause();
      else if (!userPaused && document.readyState === "complete") play();
    }, { threshold: 0.15 }).observe(film);
  }

  /* swipeable exhibitions: arrows and mouse drag */
  var rail = $(".rail");
  if (rail) {
    $$("[data-rail]").forEach(function (b) { b.addEventListener("click", function () { rail.scrollBy({ left: b.dataset.rail * rail.firstElementChild.offsetWidth, behavior: reduced ? "auto" : "smooth" }); }); });
    var down = null, moved = false;
    rail.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") { down = { x: e.clientX, s: rail.scrollLeft }; moved = false; } });
    window.addEventListener("pointermove", function (e) { if (!down) return; var d = e.clientX - down.x; if (Math.abs(d) > 5) { moved = true; rail.classList.add("dragging"); rail.scrollLeft = down.s - d; } });
    window.addEventListener("pointerup", function () { down = null; rail.classList.remove("dragging"); });
    rail.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
    rail.addEventListener("dragstart", function (e) { e.preventDefault(); });
  }

  /* programme preview */
  $$("[data-preview]").forEach(function (a) {
    var show = function () { $$(".preview img").forEach(function (i) { i.classList.toggle("on", i.dataset.slug === a.dataset.preview); }); };
    a.addEventListener("pointerenter", show); a.addEventListener("focus", show);
  });

  /* works filter */
  $$("[data-filter]").forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.dataset.filter;
      $$("[data-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      $$(".work").forEach(function (w) { w.hidden = !(f === "all" || w.dataset.group === f || w.dataset.artist === f); });
    });
  });

  /* light in the dark: a slow light crosses the painting and follows the hand */
  $$(".phead.lit, .salon").forEach(function (h) {
    var g = $(".glow", h) || h, last = 0, t = 0, seen = true;
    var at = function (x, y) { g.style.setProperty("--mx", x + "%"); g.style.setProperty("--my", y + "%"); };
    var to = function (e) { var r = g.getBoundingClientRect(); last = Date.now(); at((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); };
    h.addEventListener("pointermove", to, { passive: true }); h.addEventListener("pointerdown", to, { passive: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(g);
    (function go() { t += 0.006; if (seen && Date.now() - last > 2600) at(52 + Math.sin(t) * 26, 46 + Math.sin(t * 0.8) * 24); requestAnimationFrame(go); })();
  });
  if (window.IntersectionObserver) { var qo = new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) x.target.classList.add("on"); }); }, { threshold: 0.25 }); $$(".qband").forEach(function (q) { qo.observe(q); }); }
  else $$(".qband").forEach(function (q) { q.classList.add("on"); });

  /* journal: topics, and twelve articles at a time */
  var jm = $("[data-jmore]");
  if (jm) {
    var jf = "all", jn = 12, jc = $$("#articles .jcard");
    try { var sv = JSON.parse(history.state && history.state.j || "null"); if (sv) { jf = sv[0]; jn = sv[1]; } } catch (e) {}
    var jdraw = function () {
      var m = jc.filter(function (c) { return jf === "all" || c.dataset.cat === jf; });
      jc.forEach(function (c) { var i = m.indexOf(c); c.hidden = i < 0 || i >= jn; });
      $$("[data-jfilter]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.jfilter === jf); });
      jm.hidden = m.length <= jn;
      $(".jcount").textContent = "Showing " + Math.min(jn, m.length) + " of " + m.length + " articles";
      try { history.replaceState({ j: JSON.stringify([jf, jn]) }, ""); } catch (e) {}
      return m;
    };
    $$("[data-jfilter]").forEach(function (b) { b.addEventListener("click", function () { jf = b.dataset.jfilter; jn = 12; jdraw(); }); });
    jm.addEventListener("click", function () { var from = jn; jn += 12; var n = jdraw()[from]; if (n) $("a", n).focus({ preventScroll: true }); });
    jdraw();
  }

  /* forms open the visitor's own email app */
  var q = new URLSearchParams(location.search).get("work"), field = $("#f-work");
  if (q && field) field.value = q.slice(0, 200);
  $$("form[data-mailto]").forEach(function (form) {
    var text = "";
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var lines = [];
      new FormData(form).forEach(function (v, k) { if (v) lines.push(k + ": " + v); });
      text = lines.join("\r\n");
      var subject = form.dataset.subject + (field && field.value ? ": " + field.value : "");
      $(".after", form).hidden = false;
      location.href = "mailto:" + form.dataset.mailto + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
    });
    var copy = $("[data-copy]", form);
    if (copy) copy.addEventListener("click", function () { navigator.clipboard.writeText(text).then(function () { copy.textContent = "Copied"; }); });
  });

  /* sections arrive softly */
  var fades = $$(".fade");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }); }, { rootMargin: "0px 0px -6% 0px" });
    fades.forEach(function (f) { io.observe(f); });
  } else fades.forEach(function (f) { f.classList.add("in"); });
})();

/* ===== showstopper: lights out, strip, full screen viewer ===== */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };

  $$(".lights").forEach(function (sec) {
    var btn = sec.querySelector("[data-lamp]"), manual = null, at = 0, queued = false;
    function paint(n, g) {
      sec.style.setProperty("--n", n.toFixed(3)); sec.style.setProperty("--g", g.toFixed(3));
      sec.classList.toggle("night", n > .5);
      var dark = n > .5; btn.textContent = dark ? "Lights on" : "Lights off"; btn.setAttribute("aria-pressed", dark);
    }
    function frame() {
      queued = false;
      if (manual !== null && Math.abs(window.scrollY - at) > 80) manual = null;
      if (manual !== null) return paint(manual, manual);
      var r = sec.getBoundingClientRect(), span = r.height - window.innerHeight;
      var p = reduced || span <= 0 ? 0 : clamp(-r.top / span);
      paint(clamp((p - .18) / .24), clamp((p - .36) / .3));
    }
    window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true });
    btn.addEventListener("click", function () { manual = sec.classList.contains("night") ? 0 : 1; at = window.scrollY; paint(manual, manual); });
    if (!reduced) { sec.style.transition = "none"; }
    frame();
  });

  var strip = document.querySelector(".strip");
  if (strip) $$("[data-strip]").forEach(function (b) { b.addEventListener("click", function () { strip.scrollBy({ left: b.dataset.strip * strip.clientWidth * .7, behavior: reduced ? "auto" : "smooth" }); }); });

  var box = null, list = [], i = 0, opener = null;
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function build() {
    box = el("div", "viewer"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Work, full screen"); box.hidden = true;
    box.innerHTML = '<div class="viewer-top"><span class="v-count"></span><button type="button" class="v" data-v="close">Close</button></div>' +
      '<div class="viewer-stage"><img alt=""></div><div class="viewer-base"><div><h2></h2><p class="v-who"></p><p class="v-sub"></p></div>' +
      '<div class="viewer-nav"><button type="button" class="v" data-v="-1" aria-label="Previous work">←</button><button type="button" class="v" data-v="1" aria-label="Next work">→</button><a class="btn v-enq">Enquire</a></div></div>';
    document.body.appendChild(box);
    box.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; if (b.dataset.v === "close") close(); else show(i + Number(b.dataset.v)); });
    document.addEventListener("keydown", function (e) {
      if (box.hidden) return;
      if (e.key === "Escape") close(); else if (e.key === "ArrowRight") show(i + 1); else if (e.key === "ArrowLeft") show(i - 1);
      else if (e.key === "Tab") { var f = $$("button,a", box), k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
  }
  function show(k) {
    i = (k + list.length) % list.length; var d = list[i].dataset, im = box.querySelector("img");
    im.src = d.zoom; im.alt = d.title + " by " + d.artistName + (d.zoom.indexOf("-glow-") > 0 ? ", glowing in the dark" : "");
    box.querySelector("h2").textContent = d.title; box.querySelector(".v-who").textContent = d.artistName; box.querySelector(".v-sub").textContent = d.sub;
    box.querySelector(".v-enq").href = d.enq; box.querySelector(".v-count").textContent = (i + 1) + " / " + list.length;
  }
  function close() { box.hidden = true; document.documentElement.style.overflow = ""; if (opener) opener.focus(); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-zoom]"); if (!t) return;
    if (!box) build();
    var scope = t.closest(".wall,.strip") || t.parentNode;
    list = $$("[data-zoom]", scope).filter(function (x) { return !x.closest("[hidden]"); });
    opener = t; box.hidden = false; document.documentElement.style.overflow = "hidden"; show(list.indexOf(t)); box.querySelector('[data-v="close"]').focus();
  });
})();
/* the film starts from Philippe de Kraan's painting as the visitor steps in */
document.addEventListener("click", function (e) { if (e.target.closest("[data-enter]")) { var v = document.querySelector(".film video"); if (v) { try { v.currentTime = 0; } catch (x) {} } } });

/* the light on the Chagall outline follows the pointer, and drifts by itself on phones */
(function () {
  var room = document.querySelector(".ch-room"); if (!room) return;
  var L = room.querySelector(".chlines"), hand = -1e4, seen = false, s = 0;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  function light(x, y) { L.style.setProperty("--mx", x * 100 + "%"); L.style.setProperty("--my", y * 100 + "%"); }
  room.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    var r = L.getBoundingClientRect(); hand = performance.now(); light((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  function drift() { if (!seen) return; if (performance.now() - hand > 3000) { s += 0.008; light(0.5 + Math.sin(s) * 0.42, 0.42 + Math.sin(s * 0.7) * 0.36); } requestAnimationFrame(drift); }
  new IntersectionObserver(function (en) { var v = en[0].isIntersecting; if (v && !seen) { seen = true; drift(); } else if (!v) seen = false; }).observe(room);
})();

/* room pictures load only as they come near the screen */
(function () {
  var pics = document.querySelectorAll("image[data-href]"); if (!pics.length) return;
  var put = function (i) { i.setAttribute("href", i.getAttribute("data-href")); i.removeAttribute("data-href"); };
  if (!("IntersectionObserver" in window)) { pics.forEach(put); return; }
  var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.querySelectorAll("image[data-href]").forEach(put); } }); }, { rootMargin: "700px" });
  pics.forEach(function (i) { io.observe(i.ownerSVGElement); });
  window.addEventListener("beforeprint", function () { document.querySelectorAll("image[data-href]").forEach(put); });
})();

/* fetch the next page as soon as a finger touches its link (Safari has no speculation rules) */
(function () {
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) return;
  if (navigator.connection && navigator.connection.saveData) return;
  var done = {}, go = function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a || a.origin !== location.origin) return;
    var u = a.href.split("#")[0]; if (done[u] || u === location.href.split("#")[0]) return; done[u] = 1;
    fetch(u, { credentials: "same-origin" }).catch(function () {});
  };
  document.addEventListener("touchstart", go, { passive: true, capture: true }); document.addEventListener("mouseover", go, { passive: true });
})();
