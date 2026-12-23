/* ARCH Training — site behaviour. No dependencies. */
(function () {
  "use strict";
  var d = document, root = d.documentElement;
  root.classList.remove("no-js");
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener: function () {} };
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };

  /* Preview shim: pages link with clean URLs (/marlboro). When the files are opened directly
     (file:// or a preview that serves marlboro.html), point links at the .html files instead. */
  (function () {
    var p = location.pathname;
    var preview = location.protocol === "file:" || /\.html$/i.test(p);
    if (!preview) return;
    $$('a[href^="/"]').forEach(function (a) {
      var h = a.getAttribute("href");
      if (/^\/\//.test(h) || /^\/(api|assets)\//.test(h)) return;
      var m = h.match(/^\/([^?#]*)([?#].*)?$/);
      if (!m) return;
      var page = m[1] ? m[1].replace(/\/$/, "") + ".html" : "index.html";
      a.setAttribute("href", page + (m[2] || ""));
    });
  })();

  /* Header: solid after scrolling past the hero */
  var hdr = $(".hdr");
  var onScroll = function () { if (hdr) hdr.classList.toggle("is-solid", window.scrollY > 40); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Dropdowns */
  var items = $$(".nav__item[data-dd]");
  var closeAll = function (except) { items.forEach(function (it) { if (it !== except) { it.classList.remove("is-open"); var b = $(".nav__btn", it); if (b) b.setAttribute("aria-expanded", "false"); } }); };
  items.forEach(function (it) {
    var btn = $(".nav__btn", it);
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !it.classList.contains("is-open");
      closeAll(it);
      it.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    it.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { it.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); btn.focus(); }
    });
    it.addEventListener("focusout", function (e) { if (!it.contains(e.relatedTarget) && window.innerWidth > 1180) { it.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
  });
  d.addEventListener("click", function (e) { if (!e.target.closest(".nav")) closeAll(); });

  /* Mobile menu */
  var burger = $(".burger"), nav = $("#site-nav");
  if (burger && nav) {
    var setMenu = function (open) {
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("is-open", open);
      d.body.classList.toggle("menu-open", open);
      if (hdr) hdr.classList.toggle("is-solid", open || window.scrollY > 40);
    };
    burger.addEventListener("click", function () { if (window.ArchMobileNav && window.innerWidth <= 1180 && window.ArchMobileNav.toggle()) return; setMenu(burger.getAttribute("aria-expanded") !== "true"); });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); burger.focus(); } });
    window.addEventListener("resize", function () { if (window.innerWidth > 1180) setMenu(false); });
  }

  /* Sticky mobile CTA: show after the hero, hide near the footer or any free-pass section */
  var sticky = $(".sticky-cta");
  if (sticky && "IntersectionObserver" in window) {
    d.body.classList.add("has-sticky");
    var hide = 0;
    var targets = $$(".hero, .phero, .ftr, .pass, [data-hide-sticky]");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.__vis = en.isIntersecting; });
      hide = targets.some(function (t) { return t.__vis; });
      sticky.classList.toggle("is-on", !hide);
      sticky.setAttribute("aria-hidden", hide ? "true" : "false");
      $$("a", sticky).forEach(function (a) { a.tabIndex = hide ? -1 : 0; });
    }, { threshold: 0.05 });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* Reveal on scroll */
  if ("IntersectionObserver" in window && !reduce.matches) {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); rio.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".rv").forEach(function (el) { rio.observe(el); });
  } else { $$(".rv").forEach(function (el) { el.classList.add("is-in"); }); }

  /* Background videos honour Reduce Motion */
  var vids = $$("video[data-autoplay]");
  var syncVideos = function () { vids.forEach(function (v) { if (reduce.matches) { v.pause(); v.removeAttribute("autoplay"); } else { var p = v.play(); if (p && p.catch) p.catch(function () {}); } }); };
  /* Start background video only after the page has loaded, so it never competes with the
     first paint (the poster image shows until then). */
  if (d.readyState === "complete") syncVideos(); else window.addEventListener("load", syncVideos, { once: true });
  if (reduce.addEventListener) reduce.addEventListener("change", syncVideos);

  /* Pricing toggles: [data-pricing] holds buttons with data-set="term:monthly" etc. */
  $$("[data-pricing]").forEach(function (box) {
    var state = { term: box.getAttribute("data-term") || "monthly", rate: box.getAttribute("data-rate") || "standard" };
    var render = function () {
      $$("[data-set]", box).forEach(function (b) { var kv = b.getAttribute("data-set").split(":"); b.setAttribute("aria-pressed", state[kv[0]] === kv[1] ? "true" : "false"); });
      $$("[data-show]", box).forEach(function (el) {
        var ok = el.getAttribute("data-show").split(" ").every(function (cond) { var kv = cond.split(":"); return state[kv[0]] === kv[1]; });
        el.classList.toggle("is-on", ok);
      });
      $$("[data-join]", box).forEach(function (a) {
        /* data-monthly-standard etc.: a link for one term at one rate only (e.g. WellnessLiving checkout for month-to-month at the standard rate) */
        var href = a.getAttribute("data-" + state.term + "-" + state.rate) || a.getAttribute("data-" + state.term) || a.getAttribute("href");
        var planValue = a.getAttribute("data-plan") + (state.term === "access247" ? " — 24/7 Access" : " — Month-to-Month") + (state.rate === "military" ? " (Military/First Responder)" : "");
        /* Joining from a page without its own form: open the membership form with the plan pre-selected */
        if (/^\/membership#join$/.test(href)) {
          href = "/membership?plan=" + encodeURIComponent(planValue) + "#join";
          if (location.protocol === "file:" || /\.html$/i.test(location.pathname)) href = href.replace(/^\/membership/, "membership.html");
        }
        a.setAttribute("href", href);
        var ext = /^https?:/.test(href);
        if (ext) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
        a.setAttribute("data-plan-value", planValue);
      });
    };
    $$("[data-set]", box).forEach(function (b) { b.addEventListener("click", function () { var kv = b.getAttribute("data-set").split(":"); state[kv[0]] = kv[1]; render(); }); });
    render();
  });

  /* Join buttons that fall back to the on-page inquiry form pre-select the plan */
  d.addEventListener("click", function (e) {
    var a = e.target.closest("[data-plan-value]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.charAt(0) !== "#") return;
    var sel = d.querySelector('select[name="plan"]');
    if (sel) { var v = a.getAttribute("data-plan-value"); $$("option", sel).forEach(function (o) { if (o.value === v) sel.value = v; }); }
  });

  /* Trainer filter */
  var filt = $("[data-filter]");
  if (filt) {
    var cards = $$("[data-locs]");
    var count = $("[data-filter-count]");
    var apply = function (loc) {
      $$("button", filt).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-loc") === loc ? "true" : "false"); });
      var n = 0;
      cards.forEach(function (c) { var show = loc === "all" || c.getAttribute("data-locs").split(" ").indexOf(loc) > -1; c.hidden = !show; if (show) n++; });
      if (count) count.textContent = n + (n === 1 ? " coach" : " coaches");
    };
    $$("button", filt).forEach(function (b) { b.addEventListener("click", function () { apply(b.getAttribute("data-loc")); try { history.replaceState(null, "", "?location=" + b.getAttribute("data-loc")); } catch (er) {} }); });
    var q = new URLSearchParams(location.search).get("location");
    apply(q && /^(marlboro|freehold|eatontown)$/.test(q) ? q : "all");
  }

  /* Forms */
  var cfg = window.ARCH_CONFIG || {};
  var params = new URLSearchParams(location.search);
  $$("form[data-form]").forEach(function (form) {
    /* Pre-fill non-personal choices from the URL (?trainer= ?location= ?plan= ?topic=) */
    ["trainer", "location", "plan", "topic"].forEach(function (k) {
      var v = params.get(k); if (!v) return;
      $$('[name="' + k + '"], [data-prefill="' + k + '"]', form).forEach(function (el) {
        if (el.tagName === "SELECT") { $$("option", el).forEach(function (o) { if (o.value.toLowerCase() === v.toLowerCase()) el.value = o.value; }); }
        else if (el.type === "checkbox" || el.type === "radio") { if (el.value.toLowerCase() === v.toLowerCase()) el.checked = true; }
      });
    });

    var status = $(".form-status", form);
    var show = function (msg, ok) { if (!status) return; status.innerHTML = msg; status.className = "form-status is-on" + (ok ? " form-status--ok" : ""); status.focus && status.focus(); };

    var validate = function () {
      var firstBad = null;
      $$(".field", form).forEach(function (f) {
        var bad = false;
        var req = f.hasAttribute("data-required");
        var inputs = $$("input, select, textarea", f);
        if (f.tagName === "FIELDSET" && req) { bad = !inputs.some(function (i) { return i.checked; }); }
        else { inputs.forEach(function (i) { if (i.type === "checkbox" || i.type === "radio") return; if (!i.checkValidity()) bad = true; }); }
        f.classList.toggle("is-invalid", bad);
        if (bad && !firstBad) firstBad = f;
      });
      if (firstBad) { var el = $("input, select, textarea", firstBad); if (el) el.focus(); }
      return !firstBad;
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate()) { show("Please complete the highlighted fields."); return; }
      var fileIn = $('input[type="file"]', form);
      if (fileIn && fileIn.files && fileIn.files[0] && fileIn.files[0].size > 5 * 1024 * 1024) {
        var ff = fileIn.closest(".field"); if (ff) ff.classList.add("is-invalid");
        show("That file is over 5 MB. Please attach a smaller PDF or Word document."); return;
      }
      form.classList.add("is-busy");
      var btn = $('button[type="submit"]', form); var label = btn ? btn.innerHTML : "";
      if (btn) btn.textContent = "Sending…";
      var name = form.getAttribute("data-form");
      var firstIn = $('[name="first_name"], [name="parent_first_name"]', form);
      var done = function () {
        if (window.ArchTrack) window.ArchTrack.formSuccess(name, form.getAttribute("data-form-label") || name);
        if (window.ArchAnalytics) { window.ArchAnalytics.track("form_submit"); window.ArchAnalytics.flush(); }
        /* Hand the thank-you page this form's message and the visitor's first name (this tab only), then go there.
           The short pause lets the GA4 / Meta conversion calls leave before the page changes. */
        try { sessionStorage.setItem("arch_thanks", JSON.stringify({ form: name, label: form.getAttribute("data-form-label") || "", html: form.getAttribute("data-success") || "", first: firstIn ? String(firstIn.value || "").trim().slice(0, 40) : "" })); } catch (er) {}
        var ty = (location.protocol === "file:" || /\.html$/i.test(location.pathname)) ? "thank-you.html" : "/thank-you";
        if (btn) btn.textContent = "Sent";
        setTimeout(function () { location.href = ty; }, 450);
      };
      if ($(".hp input", form) && $(".hp input", form).value) { done(); return; } /* bot: act normal, send nothing */
      if (!window.CrmStore) { form.classList.remove("is-busy"); if (btn) btn.innerHTML = label; show(form.getAttribute("data-error") || "We couldn't send your message just now. Please call us: Marlboro <a href=\"tel:+17323959997\">(732) 395-9997</a> · Freehold <a href=\"tel:+17328898295\">(732) 889-8295</a> · Eatontown <a href=\"tel:+17322025554\">(732) 202-5554</a>."); return; }
      /* Send to the CRM. Move on after success, or after 6 seconds if the network is slow. */
      var finished = false;
      var timer = setTimeout(function () { if (!finished) { finished = true; done(); } }, 6000);
      window.CrmStore.submit(form)
        .then(function () { if (!finished) { finished = true; clearTimeout(timer); done(); } })
        .catch(function () {
          if (finished) return; finished = true; clearTimeout(timer);
          form.classList.remove("is-busy"); if (btn) btn.innerHTML = label;
          show(form.getAttribute("data-error") || "We couldn't send your message just now. Please call us: Marlboro <a href=\"tel:+17323959997\">(732) 395-9997</a> · Freehold <a href=\"tel:+17328898295\">(732) 889-8295</a> · Eatontown <a href=\"tel:+17322025554\">(732) 202-5554</a>.");
        });
    });
    form.addEventListener("input", function (e) { var f = e.target.closest(".field"); if (f && f.classList.contains("is-invalid")) f.classList.remove("is-invalid"); });
  });

  /* FAQ: only one answer open at a time (across every FAQ list on the page) */
  var faqs = $$(".faq details");
  faqs.forEach(function (dt) {
    dt.addEventListener("toggle", function () {
      if (!dt.open) return;
      faqs.forEach(function (other) { if (other !== dt && other.open) other.open = false; });
    });
  });

  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* Elfsight AI chatbot: its loader is fetched only after the page has finished loading,
     so it never competes with the hero image or video. */
  (function () {
    if (!d.querySelector('[class^="elfsight-app-"]')) return;
    var go = function () {
      if (d.querySelector('script[src*="elfsightcdn.com/platform.js"]')) return;
      var s = d.createElement("script"); s.src = "https://elfsightcdn.com/platform.js"; s.async = true; d.body.appendChild(s);
    };
    var later = function () { setTimeout(function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(go); }, 1500); };
    if (d.readyState === "complete") later(); else window.addEventListener("load", later, { once: true });
  })();

  /* Holiday gift offer pop-up (December 2026). Shows once per browser session, a few seconds
     after the page loads, and switches itself off after 31 Dec 2026. No cookies: the "seen" flag
     lives in sessionStorage, with an in-memory fallback when storage is blocked. */
  (function () {
    var GIFT_END = Date.UTC(2027, 0, 1, 5); // 1 Jan 2027, 00:00 New York time
    var GIFT_URL = "https://app.wellnessliving.com/rs/catalog-view.html?id_sale=5&k_business=737778&k_id=4383357";
    var KEY = "arch_gift_2026_seen";
    if (Date.now() >= GIFT_END || !window.HTMLDialogElement) return;
    var p = location.pathname.replace(/\.html$/i, "").replace(/\/$/, "");
    if (/(thank-you|^\/404|^\/admin|privacy-policy|crm-setup)/.test(p) || d.querySelector("[data-no-gift]")) return;
    var mem = false;
    var seen = function () { try { return sessionStorage.getItem(KEY) === "1"; } catch (e) { return mem; } };
    var mark = function () { mem = true; try { sessionStorage.setItem(KEY, "1"); } catch (e) {} };
    if (seen()) return;

    var open = function () {
      if (seen()) return;
      if (d.querySelector("dialog[open]") || root.classList.contains("mnav-open")) { setTimeout(open, 3000); return; }
      mark();
      var dlg = d.createElement("dialog");
      dlg.className = "gift";
      dlg.setAttribute("aria-labelledby", "gift-title");
      dlg.setAttribute("aria-describedby", "gift-desc");
      dlg.setAttribute("aria-modal", "true");
      var items = ["8 One-Hour Personal Training Sessions", "1 Month Unlimited Gym Membership", "Nutritional Guidance", "$20 Jersey Shore Supplements Gift Card", "InBody Scan &amp; Fitness Assessment", "Ready to Go Gift Box"];
      dlg.innerHTML =
        '<button class="gift__x" type="button" aria-label="Close gift offer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>' +
        '<div class="gift__in"><div class="gift__media"><img src="assets/media/photos/holiday-gift-box-2026.webp" alt="ARCH Training gift card in a black gift box tied with a red bow" width="1280" height="720"></div>' +
        '<div class="gift__body"><span class="label label--red">December exclusive</span>' +
        '<h2 id="gift-title">Give the Gift of Fitness!</h2>' +
        '<p id="gift-desc">Give someone the ultimate fitness kickstart or invest in yourself!</p>' +
        '<ul class="checks gift__list">' + items.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>" +
        '<div class="gift__deal"><p class="gift__price"><s>$1,000 value</s> <b>Only $500!</b></p>' +
        '<a class="btn btn--block gift__buy" href="' + GIFT_URL + '" target="_blank" rel="noopener" data-track="gift-popup-buy">Buy the Gift Package<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M3 12h17M14 5l7 7-7 7"/></svg><span class="sr-only"> (opens in a new tab)</span></a></div>' +
        '<div class="gift__foot"><p class="gift__fine">December exclusive. Available to new members only.</p>' +
        '<button class="gift__no" type="button">No thanks</button></div></div></div>';
      d.body.appendChild(dlg);
      // If the photo can't load, drop its column rather than show a broken image.
      var gimg = $(".gift__media img", dlg);
      var noImg = function () { var m = $(".gift__media", dlg); if (m) m.parentNode.removeChild(m); dlg.classList.add("gift--noimg"); };
      if (gimg.complete && !gimg.naturalWidth) noImg(); else gimg.addEventListener("error", noImg);
      var prev = d.activeElement;
      var close = function () { dlg.close(); };
      $(".gift__x", dlg).addEventListener("click", close);
      $(".gift__no", dlg).addEventListener("click", close);
      $(".gift__buy", dlg).addEventListener("click", function () { setTimeout(close, 0); });
      dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
      dlg.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return;
        var f = $$('a[href], button:not([disabled])', dlg).filter(function (x) { return x.getClientRects().length > 0; });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (d.activeElement === first || d.activeElement === dlg)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      });
      dlg.addEventListener("close", function () {
        dlg.parentNode && dlg.parentNode.removeChild(dlg);
        if (prev && prev.focus && d.contains(prev)) { try { prev.focus({ preventScroll: true }); } catch (e) {} }
      });
      dlg.showModal();
      dlg.scrollTop = 0;
    };
    var start = function () { setTimeout(open, 4000); };
    if (d.readyState === "complete") start(); else window.addEventListener("load", start, { once: true });
  })();
})();
