/* ARCH Training — cookieless analytics.
 * No cookies, no IDs, no personal data. Counts page views, visits (one per browser tab session),
 * phone taps, email clicks, outbound links, form starts and form submits, with device type and
 * traffic source. Events are batched and sent with navigator.sendBeacon to /api/collect. */
(function () {
  "use strict";
  if (/^\/admin/.test(location.pathname) || location.protocol === "file:" || /\.html$/i.test(location.pathname)) return;
  var queue = [], ss = null;
  try { ss = window.sessionStorage; ss.setItem("__a", "1"); ss.removeItem("__a"); } catch (e) { ss = null; }

  var device = (function () {
    var w = Math.min(window.innerWidth || 1024, screen.width || 1024);
    if (/Mobi|Android|iPhone/i.test(navigator.userAgent) || w < 700) return "mobile";
    if (/iPad|Tablet/i.test(navigator.userAgent) || w < 1100) return "tablet";
    return "desktop";
  })();

  function source() {
    var cached = ss && ss.getItem("arch_src"); if (cached) return cached;
    var q = new URLSearchParams(location.search), s = "Direct";
    var utm = q.get("utm_source");
    var ref = document.referrer && document.referrer.indexOf(location.origin) !== 0 ? document.referrer : "";
    if (utm) s = utm.toLowerCase() === "facebook" || utm.toLowerCase() === "instagram" || utm.toLowerCase() === "fb" || utm.toLowerCase() === "ig" ? "Meta ads" : utm;
    else if (q.get("gclid")) s = "Google ads";
    else if (q.get("fbclid")) s = "Facebook";
    else if (ref) {
      var h = ""; try { h = new URL(ref).hostname.replace(/^www\./, ""); } catch (e) {}
      if (/google\./.test(h)) s = "Google"; else if (/bing\.|duckduckgo|yahoo/.test(h)) s = "Other search";
      else if (/facebook|fb\.com/.test(h)) s = "Facebook"; else if (/instagram/.test(h)) s = "Instagram";
      else s = h || "Referral";
    }
    s = s.slice(0, 40);
    if (ss) ss.setItem("arch_src", s);
    return s;
  }
  var src = source();
  var path = location.pathname.replace(/\.html$/, "") || "/";

  function track(t, p) { queue.push({ t: t, p: (p || path).slice(0, 120), s: src, d: device }); if (queue.length >= 20) flush(); }
  function flush() {
    if (!queue.length) return;
    var body = JSON.stringify({ events: queue.splice(0, 50) });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/api/collect", new Blob([body], { type: "text/plain" }))) return;
    } catch (e) {}
    try { fetch("/api/collect", { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain" } }); } catch (e) {}
  }

  if (ss && !ss.getItem("arch_visit")) { ss.setItem("arch_visit", "1"); track("session"); }
  track("view");

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var href = a.getAttribute("href") || "";
    if (/^tel:/i.test(href)) track("call");
    else if (/^mailto:/i.test(href)) track("email");
    else if (/^https?:/i.test(href) && a.hostname !== location.hostname) track("outbound");
  }, true);

  var started = {};
  document.addEventListener("focusin", function (e) {
    var f = e.target.closest && e.target.closest("form[data-form]"); if (!f) return;
    var k = f.getAttribute("data-form"); if (started[k]) return; started[k] = 1; track("form_start");
  });

  window.ArchAnalytics = { track: track, flush: flush };
  setInterval(flush, 10000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") flush(); });
  window.addEventListener("pagehide", flush);
})();
