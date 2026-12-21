/* ARCH Training — Meta Pixel + GA4 loader and conversion events.
   Reads window.ARCH_CONFIG (config.js). Tags load only when their ID is set.
   No form values, names, emails or phone numbers are ever sent to either platform. */
(function () {
  "use strict";
  var cfg = window.ARCH_CONFIG || {};
  var log = function () { if (cfg.debug && window.console) console.log.apply(console, ["[ArchTrack]"].concat([].slice.call(arguments))); };
  var hasGA = !!cfg.ga4Id, hasMeta = !!cfg.metaPixelId;
  var uid = function () { return "ev-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); };

  if (hasGA) {
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.ga4Id);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    /* page_location without query string keeps any stray personal data out of analytics */
    window.gtag("config", cfg.ga4Id, { page_location: location.origin + location.pathname, page_title: document.title });
  }
  if (hasMeta) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", cfg.metaPixelId);
    window.fbq("track", "PageView");
  }

  var ga = function (name, params) { log("GA4", name, params || {}); if (hasGA) window.gtag("event", name, params || {}); };
  var meta = function (kind, name, params, eventID) { log("Meta", kind, name, params || {}, eventID || ""); if (hasMeta) window.fbq(kind, name, params || {}, eventID ? { eventID: eventID } : undefined); };

  var fired = {};
  var once = function (key) { if (fired[key]) return false; try { if (sessionStorage.getItem("arch_fired_" + key)) return false; sessionStorage.setItem("arch_fired_" + key, "1"); } catch (e) {} fired[key] = 1; return true; };

  var Track = {
    event: ga,
    /* Called by site.js only after the form endpoint confirms the submission ({ok:true}). */
    formSuccess: function (formName, label) {
      var id = uid();
      ga("generate_lead", { form_name: formName, form_label: label });
      if ((cfg.metaLeadForms || []).indexOf(formName) > -1) meta("track", "Lead", { content_name: label, content_category: formName }, id);
      else meta("trackCustom", "InquirySubmitted", { content_name: label, content_category: formName }, id);
    },
    /* Free 3 Class Pass — confirmed submissions only. One per browser session. */
    freePassLead: function (source) {
      if (!once("free_pass_lead")) { log("Free pass Lead already sent this session; skipped."); return; }
      var id = uid();
      ga("generate_lead", { form_name: "free-3-class-pass", form_label: "Free 3 Class Pass", method: source });
      meta("track", "Lead", { content_name: "Free 3 Class Pass", content_category: "free-3-class-pass" }, id);
    }
  };
  window.ArchTrack = Track;

  /* Secondary engagement: phone and CTA clicks */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a, button");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (/^tel:/i.test(href)) {
      var loc = a.getAttribute("data-loc") || "";
      ga("click_call", { location: loc, link_text: (a.textContent || "").trim().slice(0, 60) });
      meta("trackCustom", "PhoneClick", { location: loc });
      return;
    }
    var t = a.getAttribute("data-track");
    if (t) { ga("cta_click", { cta_id: t, link_text: (a.textContent || "").trim().slice(0, 60), link_url: href.split("?")[0] }); meta("trackCustom", "CTAClick", { cta_id: t }); }
  }, true);

  /* WellnessLiving widget messages (lead capture iframe posts { source: "wl-widget", type, ... }) */
  var page = document.body ? document.body.getAttribute("data-page") : "";
  window.addEventListener("message", function (e) {
    var okOrigin = /(^|\.)wellnessliving\.com$/i.test((function () { try { return new URL(e.origin).hostname; } catch (er) { return ""; } })());
    if (!okOrigin || !e.data || typeof e.data !== "object" || e.data.source !== "wl-widget") return;
    var type = e.data.type || "", name = (e.data.event && (e.data.event.name || e.data.event.event)) || e.data.name || "";
    log("WellnessLiving message", type, name || "", e.data);
    if (cfg.freePassConfirm !== "message") return;
    var list = cfg.wlLeadEvents || [];
    if (list.length && (list.indexOf(type) > -1 || (name && list.indexOf(name) > -1))) Track.freePassLead("widget_message");
  });

  /* Thank-you page confirmation: only counts when the visitor was on the pass page in this session. */
  var start = function () {
    var pg = document.body.getAttribute("data-page");
    if (pg === "free-3-class-pass") { try { sessionStorage.setItem("arch_fp_armed", String(Date.now())); } catch (e) {} }
    if (pg === "free-3-class-pass-thank-you" && cfg.freePassConfirm === "thankyou") {
      var armed = null; try { armed = sessionStorage.getItem("arch_fp_armed"); } catch (e) {}
      var fromPass = /\/free-3-class-pass(\.html)?$/.test((function () { try { return new URL(document.referrer).pathname; } catch (er) { return ""; } })());
      if (armed && fromPass) { Track.freePassLead("thank_you_page"); try { sessionStorage.removeItem("arch_fp_armed"); } catch (e) {} }
      else log("Thank-you page opened without a pass-page visit this session; no Lead sent.");
    }
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
