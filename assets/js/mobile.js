/* ARCH Training — mobile & tablet behaviour (viewports up to 1180px).
 * Builds the mobile menu from the site navigation, turns the location gallery into a swipe carousel,
 * adds location tabs to the comparison table and labels to rate cards, and a few touch niceties.
 * Nothing here runs or changes anything on desktop widths. */
(function () {
  "use strict";
  var d = document, root = d.documentElement, body = d.body;
  var MQ = window.matchMedia("(max-width: 1180px)");
  var SMALL = window.matchMedia("(max-width: 760px)");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var ICON = {
    chev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M3 12h17M14 5l7 7-7 7"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M21 12H4M10 5l-7 7 7 7"/></svg>'
  };
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function samePage(href) {
    try { var u = new URL(href, location.href); return u.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") === location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/"); } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------------
   * 1. Mobile menu
   * --------------------------------------------------------------------- */
  var burger = $(".burger"), siteNav = $("#site-nav"), hdr = $(".hdr");
  var mnav = null, lastFocus = null, scrollY = 0;

  function buildMenu() {
    var items = $$(".nav__list > .nav__item", siteNav);
    var locCards = $$(".ftr__loc");
    var cta = $(".nav__cta .btn", siteNav);
    var primary = [], more = null, n = 0;
    items.forEach(function (it) {
      var link = $(":scope > .nav__link", it), btn = $(":scope > .nav__btn:not(.nav__btn--sub)", it), menu = $(":scope > .nav__menu", it);
      var label = (link || btn).textContent.trim();
      var current = it.classList.contains("is-current");
      if (/^more$/i.test(label) && menu) { more = $$("a", menu); return; }
      primary.push({ label: label, href: link ? link.getAttribute("href") : null, links: menu ? $$("a", menu) : null, current: current, isLoc: /^locations$/i.test(label) });
    });
    var html = '<div class="mnav__scroll"><nav aria-label="Main"><ul class="mnav__list">';
    primary.forEach(function (p, i) {
      n = i + 1;
      var num = '<span class="mnav__n" aria-hidden="true">' + (n < 10 ? "0" + n : n) + "</span>";
      var isCur = p.current || (p.href && samePage(p.href)) || (p.links && p.links.some(function (a) { return samePage(a.getAttribute("href")); }));
      if (!p.links) {
        html += '<li class="mnav__item' + (isCur ? " is-current" : "") + '"><a class="mnav__link" href="' + esc(p.href) + '"' + (samePage(p.href) ? ' aria-current="page"' : "") + ">" + num + '<span class="mnav__t">' + esc(p.label) + "</span></a></li>";
        return;
      }
      var id = "mnav-sub-" + n;
      var head = p.href
        ? '<div class="mnav__row"><a class="mnav__link" href="' + esc(p.href) + '"' + (samePage(p.href) ? ' aria-current="page"' : "") + ">" + num + '<span class="mnav__t">' + esc(p.label) + '</span></a><button type="button" class="mnav__toggle" aria-expanded="false" aria-controls="' + id + '" aria-label="Show ' + esc(p.label.toLowerCase()) + '"><span class="mnav__chev">' + ICON.chev + "</span></button></div>"
        : '<button type="button" class="mnav__link mnav__toggle-all" aria-expanded="false" aria-controls="' + id + '">' + num + '<span class="mnav__t">' + esc(p.label) + '</span><span class="mnav__chev">' + ICON.chev + "</span></button>";
      var sub = "";
      if (p.isLoc && locCards.length) {
        sub = '<div class="mnav__locs">' + locCards.map(function (c) {
          var name = $("b a", c), tel = $("a.tel", c), tag = $(".label", c), addr = $("span:not(.label)", c);
          return '<div class="mnav__loc" data-theme="' + esc(c.getAttribute("data-theme")) + '"><a class="mnav__locname" href="' + esc(name.getAttribute("href")) + '"' + (samePage(name.getAttribute("href")) ? ' aria-current="page"' : "") + ">" + esc(name.textContent) + '</a><span class="tag-247">' + esc(tag ? tag.textContent : "") + "</span><span>" + esc(addr ? addr.innerHTML.replace(/<br\s*\/?>/gi, ", ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim() : "") + "</span>" +
            (tel ? '<a class="mnav__call" href="' + esc(tel.getAttribute("href")) + '" aria-label="Call ' + esc(name.textContent) + " " + esc(tel.textContent) + '" data-loc="' + esc(tel.getAttribute("data-loc") || "") + '">' + ICON.phone + "</a>" : "") + "</div>";
        }).join("") + '<a class="mnav__locs-all" href="' + esc(p.href) + '">Compare all locations' + ICON.arrow + "</a></div>";
      } else {
        sub = '<ul class="mnav__subl">' + p.links.map(function (a) { var h = a.getAttribute("href"); return '<li><a href="' + esc(h) + '"' + (samePage(h) ? ' aria-current="page"' : "") + "><span>" + esc(a.textContent.trim()) + "</span>" + ICON.arrow + "</a></li>"; }).join("") + "</ul>";
      }
      html += '<li class="mnav__item has-sub' + (isCur ? " is-current" : "") + '">' + head + '<div class="mnav__sub" id="' + id + '"><div>' + sub + "</div></div></li>";
    });
    html += "</ul></nav>";
    if (more && more.length) {
      html += '<nav class="mnav__more" aria-labelledby="mnav-more-h"><h2 id="mnav-more-h">More</h2><ul class="mnav__morel">' + more.map(function (a) { var h = a.getAttribute("href"); return '<li><a href="' + esc(h) + '"' + (samePage(h) ? ' aria-current="page"' : "") + ">" + esc(a.textContent.trim()) + "</a></li>"; }).join("") + "</ul></nav>";
    }
    html += "</div>";
    html += '<div class="mnav__foot">' + (cta ? '<a class="btn" href="' + esc(cta.getAttribute("href")) + '" data-track="mnav-free-pass">' + esc(cta.textContent.trim()) + ICON.arrow + "</a>" : "") +
      (locCards.length ? '<p class="mnav__diallbl" id="mnav-dial-h">Call a gym</p><div class="mnav__dial" role="group" aria-labelledby="mnav-dial-h">' + locCards.map(function (c) { var name = $("b a", c), tel = $("a.tel", c); return tel ? '<a href="' + esc(tel.getAttribute("href")) + '" data-loc="' + esc(tel.getAttribute("data-loc") || "") + '" aria-label="Call ' + esc(name.textContent) + " " + esc(tel.textContent) + '">' + ICON.phone + esc(name.textContent) + "</a>" : ""; }).join("") + "</div>" : "") + "</div>";
    var el = d.createElement("div");
    el.className = "mnav"; el.id = "mnav"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Site menu"); el.hidden = true;
    el.innerHTML = html;
    // Same preview shim as site.js: in .html previews, point clean URLs at files.
    if (location.protocol === "file:" || /\.html$/i.test(location.pathname)) {
      $$('a[href^="/"]', el).forEach(function (a) { var h = a.getAttribute("href"), m = h.match(/^\/([^?#]*)([?#].*)?$/); if (m && !/^\/(api|assets)\//.test(h)) a.setAttribute("href", (m[1] ? m[1].replace(/\/$/, "") + ".html" : "index.html") + (m[2] || "")); });
    }
    hdr.parentNode.insertBefore(el, hdr.nextSibling);
    // Accordions
    $$("[aria-controls^='mnav-sub-']", el).forEach(function (b) {
      b.addEventListener("click", function () {
        var item = b.closest(".mnav__item"), open = !item.classList.contains("is-expanded");
        $$(".mnav__item.is-expanded", el).forEach(function (o) { if (o !== item) { o.classList.remove("is-expanded"); $$("[aria-expanded]", o).forEach(function (x) { x.setAttribute("aria-expanded", "false"); }); } });
        item.classList.toggle("is-expanded", open);
        b.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) setTimeout(function () { var r = item.getBoundingClientRect(), sc = $(".mnav__scroll", el), sr = sc.getBoundingClientRect(); if (r.bottom > sr.bottom) sc.scrollBy({ top: Math.min(r.bottom - sr.bottom + 12, r.top - sr.top - 8), behavior: reduce.matches ? "auto" : "smooth" }); }, 260);
      });
    });
    // Open the section for the current page so people see where they are
    var cur = $(".mnav__item.is-current.has-sub", el);
    if (cur) { cur.classList.add("is-expanded"); $$("[aria-expanded]", cur).forEach(function (x) { x.setAttribute("aria-expanded", "true"); }); }
    // Any link closes the menu (also same-page anchors)
    el.addEventListener("click", function (e) { var a = e.target.closest("a[href]"); if (a && !/^tel:|^mailto:/.test(a.getAttribute("href"))) setMenu(false, true); });
    return el;
  }

  function focusables() {
    return [burger].concat($$("a[href], button:not([disabled])", mnav).filter(function (x) { return x.offsetParent !== null || x === burger; }));
  }
  function lockScroll(on) {
    if (on) {
      scrollY = window.scrollY;
      body.style.position = "fixed"; body.style.top = -scrollY + "px"; body.style.left = "0"; body.style.right = "0"; body.style.width = "100%";
    } else {
      body.style.position = ""; body.style.top = ""; body.style.left = ""; body.style.right = ""; body.style.width = "";
      var sb = root.style.scrollBehavior; root.style.scrollBehavior = "auto"; window.scrollTo(0, scrollY); root.style.scrollBehavior = sb;
    }
  }
  function setInert(on) {
    Array.prototype.forEach.call(body.children, function (c) { if (c === mnav || c === hdr || c.tagName === "SCRIPT") return; if (on) { c.setAttribute("inert", ""); c.setAttribute("data-mnav-inert", ""); } else if (c.hasAttribute("data-mnav-inert")) { c.removeAttribute("inert"); c.removeAttribute("data-mnav-inert"); } });
    // Inside the header only the logo and burger stay usable
    $$(".hdr__call", hdr).forEach(function (x) { if (on) x.setAttribute("inert", ""); else x.removeAttribute("inert"); });
  }
  function setMenu(open, viaLink) {
    if (!mnav) return;
    var isOpen = mnav.classList.contains("is-open");
    if (open === isOpen) return;
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (open) {
      lastFocus = d.activeElement;
      mnav.hidden = false;
      lockScroll(true); setInert(true);
      root.classList.add("mnav-open");
      if (hdr) hdr.classList.add("is-solid");
      // next frame so the transition runs
      requestAnimationFrame(function () { requestAnimationFrame(function () { mnav.classList.add("is-open"); }); });
      var first = $(".mnav__item.is-current .mnav__link, .mnav__link", mnav);
      setTimeout(function () { (first || burger).focus({ preventScroll: true }); }, reduce.matches ? 0 : 60);
    } else {
      mnav.classList.remove("is-open");
      root.classList.remove("mnav-open");
      setInert(false);
      if (!viaLink) lockScroll(false); else { body.style.position = ""; body.style.top = ""; body.style.left = ""; body.style.right = ""; body.style.width = ""; window.scrollTo(0, scrollY); }
      if (hdr) hdr.classList.toggle("is-solid", window.scrollY > 40);
      setTimeout(function () { if (!mnav.classList.contains("is-open")) mnav.hidden = true; }, reduce.matches ? 0 : 360);
      if (!viaLink && lastFocus && lastFocus.focus) burger.focus({ preventScroll: true });
    }
  }

  if (burger && siteNav && hdr && !$(".hdr--min")) {
    var ensureMenu = function () {
      if (mnav) return true;
      try { mnav = buildMenu(); } catch (err) { mnav = null; root.classList.remove("has-mnav"); return false; }
      return true;
    };
    root.classList.add("has-mnav");
    burger.setAttribute("aria-controls", "mnav");
    // site.js asks this first when the burger is pressed (see "Mobile menu" there)
    window.ArchMobileNav = { toggle: function () { if (!ensureMenu()) return false; setMenu(!mnav.classList.contains("is-open")); return true; }, close: function () { if (mnav) setMenu(false); } };
    // Build the menu when the browser is idle (or on first tap), not during page load
    if (MQ.matches) { var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); }; idle(ensureMenu, { timeout: 2500 }); }
    burger.addEventListener("pointerdown", ensureMenu, { passive: true });
    d.addEventListener("keydown", function (e) {
      if (!mnav || !mnav.classList.contains("is-open")) return;
      if (e.key === "Escape") { e.preventDefault(); setMenu(false); return; }
      if (e.key === "Tab") {
        var f = focusables(), i = f.indexOf(d.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
      }
    });
    var onMQ = function () { if (!MQ.matches && mnav) setMenu(false); };
    if (MQ.addEventListener) MQ.addEventListener("change", onMQ); else MQ.addListener(onMQ);
    window.addEventListener("pageshow", function (e) { if (e.persisted && mnav) setMenu(false, true); });
  }

  var enhanced = false;
  if (!MQ.matches) {
    // Desktop: nothing else to do. Enhancements below set themselves up if the window later narrows.
    if (MQ.addEventListener) MQ.addEventListener("change", function () { if (MQ.matches) enhance(); });
    return;
  }
  enhance();

  function enhance() {
    if (enhanced) return; enhanced = true;

    /* -------------------------------------------------------------------
     * 2. Gallery carousel with counter, progress and buttons
     * ------------------------------------------------------------------- */
    $$(".gallery").forEach(function (g, gi) {
      var slides = $$(".media", g); if (slides.length < 3) return;
      g.classList.add("is-carousel");
      g.setAttribute("role", "region"); g.setAttribute("aria-roledescription", "carousel");
      g.setAttribute("aria-label", "Photos, " + slides.length + " images. Swipe to browse."); g.tabIndex = 0;
      var bar = d.createElement("div"); bar.className = "gcount";
      bar.innerHTML = '<span class="gcount__n" aria-live="polite"><b>1</b> / ' + slides.length + '</span><span class="gcount__bar" aria-hidden="true"><i></i></span><span class="gcount__btns"><button type="button" aria-label="Previous photo">' + ICON.prev + '</button><button type="button" aria-label="Next photo">' + ICON.arrow + "</button></span>";
      g.parentNode.insertBefore(bar, g.nextSibling);
      var num = $(".gcount__n b", bar), prog = $(".gcount__bar i", bar), btns = $$("button", bar);
      var idx = 0;
      var update = function () {
        var step = slides[1].offsetLeft - slides[0].offsetLeft || g.clientWidth;
        idx = Math.max(0, Math.min(slides.length - 1, Math.round(g.scrollLeft / step)));
        if (g.scrollLeft + g.clientWidth >= g.scrollWidth - 4) idx = slides.length - 1;
        num.textContent = idx + 1;
        prog.style.setProperty("--p", ((idx + 1) / slides.length * 100) + "%");
        btns[0].disabled = idx === 0; btns[1].disabled = idx === slides.length - 1;
      };
      var go = function (dir) { var t = slides[Math.max(0, Math.min(slides.length - 1, idx + dir))]; g.scrollTo({ left: t.offsetLeft - slides[0].offsetLeft, behavior: reduce.matches ? "auto" : "smooth" }); };
      btns[0].addEventListener("click", function () { go(-1); }); btns[1].addEventListener("click", function () { go(1); });
      g.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } });
      var t; g.addEventListener("scroll", function () { cancelAnimationFrame(t); t = requestAnimationFrame(update); }, { passive: true });
      update();
      // Load the next photos a little before they're swiped into view
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { var img = $("img", x.target); if (img) img.loading = "eager"; io.unobserve(x.target); } }); }, { root: g, rootMargin: "0px 100% 0px 0px" });
        slides.forEach(function (s) { io.observe(s); });
      }
    });

    /* -------------------------------------------------------------------
     * 3. Location comparison tabs + rate-card labels
     * ------------------------------------------------------------------- */
    $$("table.cmp").forEach(function (tb, ti) {
      var heads = $$("thead th", tb);
      // only the location table: its corner cell has no visible text (just a screen-reader label)
      var corner = heads[0] ? heads[0].cloneNode(true) : null;
      if (corner) $$(".sr-only", corner).forEach(function (x) { x.remove(); });
      if (heads.length !== 4 || corner.textContent.trim()) return;
      var tabs = d.createElement("div"); tabs.className = "ctabs"; tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Choose a location");
      var id = "cmp-" + ti; tb.id = tb.id || id;
      tabs.innerHTML = heads.slice(1).map(function (h, i) { return '<button type="button" role="tab" aria-controls="' + tb.id + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '" data-col="' + (i + 1) + '">' + esc(h.textContent.trim()) + "</button>"; }).join("");
      var anchor = tb.closest(".table-scroll") || tb;
      var cap = $("caption", tb);
      if (cap) { var lbl = d.createElement("p"); lbl.className = cap.className + " ctabs__label"; lbl.setAttribute("aria-hidden", "true"); lbl.textContent = cap.textContent; anchor.parentNode.insertBefore(lbl, anchor); }
      anchor.parentNode.insertBefore(tabs, anchor);
      var bt = $$("button", tabs);
      var pick = function (i, focus) { tb.setAttribute("data-col", String(i)); bt.forEach(function (b, j) { var on = j === i - 1; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }); };
      bt.forEach(function (b, j) { b.addEventListener("click", function () { pick(j + 1); }); b.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); pick(((j + (e.key === "ArrowRight" ? 1 : -1)) + 3) % 3 + 1, true); } }); });
      var q = new URLSearchParams(location.search).get("location"), start = 1;
      heads.slice(1).forEach(function (h, i) { if (q && h.textContent.trim().toLowerCase() === q.toLowerCase()) start = i + 1; });
      pick(start);
    });
    $$("table.ratetable:not(.cmp)").forEach(function (tb) {
      var heads = $$("thead th", tb).map(function (h) { return h.textContent.trim(); });
      $$("tbody tr", tb).forEach(function (tr) { $$("td", tr).forEach(function (td, i) { if (!td.hasAttribute("data-label")) td.setAttribute("data-label", heads[i + 1] || ""); }); });
    });

    /* -------------------------------------------------------------------
     * 4. No one-word last lines
     * ------------------------------------------------------------------- */
    // text-wrap: pretty/balance (mobile.css) does most of the work; this makes sure of it everywhere.
    // Done in batches (all writes, one measurement pass, then undo what doesn't fit) so it costs
    // a single layout instead of one per paragraph.
    var jobs = [];
    $$("p, li, dd, dt, figcaption, label, legend, h1, h2, h3, h4, h5, .lede, td, th, caption, .label, .eyebrow, .arrow-link, .btn, .quote, blockquote").forEach(function (el) {
      if (el.closest(".mnav, .hp, script, .sr-only, [aria-hidden=true]") || $("p, li, h1, h2, h3, h4, div, ul, ol", el)) return;
      // Hero paragraphs (often the page's LCP text) carry their pair in the HTML itself, so they are
      // never rewritten after the first paint, which would register a late LCP.
      if ($(".nobr", el)) return; // hero paragraphs already carry their pair in the HTML
      var flexy = /flex|grid/.test(getComputedStyle(el).display);
      var tw = d.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), last = null, node;
      while ((node = tw.nextNode())) {
        if (node.nodeType === 1) { if (/^(br|svg|ul|ol|div|p)$/i.test(node.tagName)) last = null; continue; }
        if (/\S/.test(node.nodeValue)) last = node;
      }
      if (!last) return;
      // Text that sits inside a flex or grid child (footer links, for one): a no-wrap span there becomes
      // its own flex item and the space before it disappears ("Train withJunior Younan").
      if (last.parentNode !== el && /flex|grid/.test(getComputedStyle(last.parentNode).display)) return;
      // A hyphenated last word (e.g. "month-to-month") only needs keeping in one piece;
      // otherwise keep the last two words together.
      var m = last.nodeValue.match(/^([\s\S]*?)(\S+[ \u00a0]+\S+)(\s*)$/);
      if (m && /[a-z]-[a-z]/i.test(m[2].split(/[ \u00a0]+/).pop())) m = last.nodeValue.match(/^([\s\S]*?)(\S+)(\s*)$/);
      if (!m || m[2].length > 32) return;
      // In flex/grid boxes (eyebrow labels, check-mark list items) loose text is an anonymous item.
      // Wrap that whole text in one span first, so the no-wrap pair never becomes a separate item
      // (which would pick up the container's gap instead of a space).
      if (flexy && last.parentNode !== el) return; // text inside a flex item: leave the row's sizing alone
      if (flexy) {
        var holder = d.createElement("span"); holder.className = "wrapline"; el.insertBefore(holder, last); holder.appendChild(last);
      }
      jobs.push({ el: el, node: last, m: m });
    });
    root.classList.add("measuring");
    jobs.forEach(function (j) { j.fitsBefore = j.el.scrollWidth <= j.el.clientWidth + 1; });          // read
    jobs.forEach(function (j) {                                                                         // write
      var span = d.createElement("span"); span.className = "nobr"; span.textContent = j.m[2];
      j.tail = d.createTextNode(j.m[3]); j.span = span; j.node.nodeValue = j.m[1];
      j.node.parentNode.insertBefore(span, j.node.nextSibling); span.parentNode.insertBefore(j.tail, span.nextSibling);
    });
    var undo = jobs.filter(function (j) { return j.fitsBefore && j.el.scrollWidth > j.el.clientWidth + 1; }); // read
    undo.forEach(function (j) { j.node.nodeValue = j.m[1] + j.m[2] + j.m[3]; j.span.remove(); j.tail.remove(); }); // write
    root.classList.remove("measuring");

    /* -------------------------------------------------------------------
     * 5. Keyboard open: get the sticky bar out of the way
     * ------------------------------------------------------------------- */
    var kbT;
    d.addEventListener("focusin", function (e) { if (e.target.matches("input:not([type=checkbox]):not([type=radio]), select, textarea")) { clearTimeout(kbT); root.classList.add("kb-open"); } });
    d.addEventListener("focusout", function () { clearTimeout(kbT); kbT = setTimeout(function () { var a = d.activeElement; if (!a || !a.matches("input, select, textarea")) root.classList.remove("kb-open"); }, 150); });

    /* -------------------------------------------------------------------
     * 6. Data saver: no autoplaying background video on Save-Data / very slow connections
     * ------------------------------------------------------------------- */
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$|^3g$/.test(c.effectiveType || ""))) {
      $$("video[data-autoplay]").forEach(function (v) { v.removeAttribute("autoplay"); v.preload = "none"; v.pause(); $$("source", v).forEach(function (s) { s.removeAttribute("src"); }); v.load(); });
    }
  }
})();
