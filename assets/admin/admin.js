/* ARCH Training — Client Manager (/admin)
 * Plain JavaScript, no build step. Talks to the Apps Script API through CrmStore.api,
 * or to the demo backend (assets/admin/demo.js) when SITE_CONFIG.endpoint is empty. */
(function () {
  "use strict";
  var C = window.CrmStore, DEMO = !C || C.demo, CFG = window.SITE_CONFIG || {};
  var BUSINESS = CFG.businessName || "ARCH Training", PHONE = CFG.phone || "";
  var app = document.getElementById("app");
  var GENERIC = ["New", "Contacted", "Booked", "Won", "Closed"];
  var GROUPS = [["membership", "Membership"], ["training", "Training"], ["youth", "Guardian Kids"], ["business", "Business"], ["careers", "Careers"], ["contact", "Contact"]];
  var PER_PAGE = 50;

  var S = {
    token: null, me: null, records: [], activity: [], tasks: [], team: [], forms: {}, templates: null, settings: null, quarantine: null, analytics: {},
    view: "dashboard", sub: "notifications", recordId: null, q: "", sel: {}, page: 0,
    f: { view: "all", form: "", stage: "", assignee: "", range: "all", tag: "" }, sort: { k: "createdAt", d: -1 },
    pipe: "membership", taskFilter: "open", anDays: 30, loadedAt: 0, auth: { state: "form", msg: "" }
  };

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function now() { return Date.now(); }
  function ts(iso) { var t = Date.parse(iso); return isNaN(t) ? 0 : t; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function ago(iso) {
    var t = ts(iso); if (!t) return "";
    var s = Math.round((now() - t) / 1000);
    if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago";
    if (s < 7 * 86400) return Math.floor(s / 86400) + "d ago";
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  }
  function waited(iso) { var h = (now() - ts(iso)) / 3600000; return h < 48 ? Math.round(h) + " hours" : Math.round(h / 24) + " days"; }
  function fullDate(iso) { var t = ts(iso); return t ? new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : ""; }
  function shortDay(s) { var p = String(s).split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2]); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); }
  function hours(h) { if (h == null) return "—"; if (h < 1) return Math.max(1, Math.round(h * 60)) + "m"; if (h < 48) return (Math.round(h * 10) / 10) + "h"; return Math.round(h / 24) + "d"; }
  function initials(name, email) { var n = String(name || email || "?").trim().split(/\s+/); return ((n[0] || "?")[0] + (n.length > 1 ? n[n.length - 1][0] : "")).toUpperCase(); }
  function member(email) { return S.team.filter(function (m) { return m.email === email; })[0]; }
  function memberName(email) { if (!email) return ""; if (email === "website") return "Website"; var m = member(email); return m && m.name ? m.name : email; }
  function firstName(n) { return String(n || "").split(" ")[0]; }
  function tagsOf(r) { return String(r.tags || "").split(",").map(function (t) { return t.trim(); }).filter(Boolean); }
  function stagesOf(r) { return (S.forms[r.form] && S.forms[r.form].stages) || GENERIC; }
  function stageIx(r) { var i = stagesOf(r).indexOf(r.status); return i < 0 ? 0 : i; }
  function recById(id) { return S.records.filter(function (r) { return r.id === id; })[0]; }
  function formLabel(k) { return (S.forms[k] && S.forms[k].label) || k; }
  function isOwner() { return S.me && S.me.role === "Owner"; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }

  var I = {
    dash: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    pipe: '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v6h-4z"/>',
    tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-7"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
    mail: '<rect x="3" y="5" width="18" height="14"/><path d="M3 7l9 6 9-6"/>',
    copy: '<rect x="9" y="9" width="12" height="12"/><path d="M5 15H3V3h12v2"/>',
    note: '<path d="M4 4h16v12H8l-4 4z"/>',
    flag: '<path d="M4 21V4h12l-2 4 2 4H4"/>',
    stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    tag: '<path d="M20 12l-8 8-9-9V3h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    out: '<path d="M9 21H4V3h5M16 17l5-5-5-5M21 12H9"/>',
    lock: '<rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    merge: '<path d="M6 3v6a6 6 0 0 0 6 6h6M15 12l3 3-3 3M6 21v-6"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
    ext: '<path d="M14 3h7v7M21 3l-9 9M19 14v7H3V5h7"/>',
    check: '<path d="M4 12l5 5L20 6"/>'
  };
  function ic(n, cls) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + ">" + (I[n] || "") + "</svg>"; }

  /* ---------- toasts & dialogs ---------- */
  function toast(msg, opts) {
    opts = opts || {};
    var box = document.getElementById("toasts"), el = document.createElement("div");
    el.className = "toast" + (opts.error ? " toast--err" : "");
    el.innerHTML = "<span>" + esc(msg) + "</span>" + (opts.action ? '<button type="button">' + esc(opts.action) + "</button>" : "");
    box.appendChild(el);
    if (opts.action) el.querySelector("button").onclick = function () { el.remove(); opts.onAction && opts.onAction(); };
    setTimeout(function () { el.remove(); }, opts.ms || (opts.error ? 6000 : 3200));
  }
  function dialog(o) {
    return new Promise(function (resolve) {
      var prev = document.activeElement, sc = document.createElement("div");
      sc.className = "dialog-scrim";
      sc.innerHTML = '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-h"><h2 id="dlg-h">' + esc(o.title) + "</h2>" + (o.body ? "<p>" + o.body + "</p>" : "") +
        (o.typed ? '<label class="field"><span>Type ' + esc(o.typed) + ' to confirm</span><input class="input" id="dlg-typed" autocomplete="off"></label>' : "") +
        '<div class="row"><button type="button" class="btn btn--ghost" data-r="0">' + esc(o.cancel || "Cancel") + '</button><button type="button" class="btn ' + (o.danger ? "btn--danger" : "") + '" data-r="1">' + esc(o.ok || "Confirm") + "</button></div></div>";
      document.body.appendChild(sc);
      var okBtn = sc.querySelector('[data-r="1"]'), typed = sc.querySelector("#dlg-typed");
      if (typed) { okBtn.disabled = true; typed.oninput = function () { okBtn.disabled = typed.value !== o.typed; }; }
      function close(v) { document.removeEventListener("keydown", key, true); sc.remove(); if (prev && prev.focus) prev.focus(); resolve(v); }
      function key(e) {
        if (e.key === "Escape") { e.stopPropagation(); close(false); }
        if (e.key === "Tab") { var f = $$("button:not([disabled]), input", sc); var i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
      }
      document.addEventListener("keydown", key, true);
      sc.addEventListener("click", function (e) { if (e.target === sc) close(false); var b = e.target.closest("[data-r]"); if (b) close(b.getAttribute("data-r") === "1"); });
      (typed || okBtn).focus();
    });
  }

  /* ---------- session + API ---------- */
  var TOKEN_KEY = "arch_crm_session";
  function saveSession(tok, exp) {
    var keep = exp - now() > 13 * 3600000, v = JSON.stringify({ token: tok, expires: exp });
    (keep ? C.local : C.session).set(TOKEN_KEY, v); (keep ? C.session : C.local).del(TOKEN_KEY);
  }
  function readSession() {
    var raw = C.session.get(TOKEN_KEY) || C.local.get(TOKEN_KEY);
    try { var s = JSON.parse(raw); if (s && s.token && s.expires > now()) return s; } catch (e) {}
    return null;
  }
  function clearSession() { C.session.del(TOKEN_KEY); C.local.del(TOKEN_KEY); }

  function call(action, data) {
    var body = Object.assign({}, data || {}, { token: S.token });
    var p = DEMO ? window.ArchCrmDemo.call(action, body) : C.api(action, body);
    return p.then(function (res) {
      if (!res) throw new Error("No response");
      if (res.error === "auth") { expire(res.message); throw new Error(res.message || "Signed out"); }
      if (!res.ok) throw new Error(res.message || res.error || "Something went wrong");
      return res;
    });
  }
  function rawCall(action, data) { return DEMO ? window.ArchCrmDemo.call(action, data) : C.api(action, data); }

  function expire(msg) {
    clearSession(); S.token = null; S.me = null; closeDrawer(true);
    S.auth = { state: "form", msg: msg || "Your session has ended. Please sign in again.", err: true };
    renderAuth();
  }

  /* ---------- boot ---------- */
  function boot() {
    document.body.classList.remove("is-loading");
    var m = location.hash.match(/^#login=([\w-]+)/);
    if (m) { redeem(m[1]); return; }
    var s = readSession();
    if (s) { S.token = s.token; startApp(); } else renderAuth();
  }

  function redeem(tok) {
    app.innerHTML = '<div class="loading"><div class="spinner" role="img" aria-label="Signing in"></div></div>';
    history.replaceState(null, "", location.pathname + location.search);
    rawCall("redeem", { token: tok }).then(function (res) {
      if (!res || !res.ok) { S.auth = { state: "form", msg: (res && res.message) || "That sign-in link has expired. Request a new one below.", err: true }; renderAuth(); return; }
      S.token = res.token; S.me = res.me; saveSession(res.token, res.expires);
      location.hash = "#dashboard"; startApp();
    }).catch(function () { S.auth = { state: "form", msg: "We couldn't reach the server. Check your connection and try again.", err: true }; renderAuth(); });
  }

  /* ---------- sign-in screen ---------- */
  function renderAuth() {
    document.title = "Sign in | Client Manager";
    var a = S.auth;
    var img = "assets/media/photos/eatontown-floor-wide-1920.webp";
    var html = '<main class="auth"><div class="auth__img" style="background-image:url(\'' + img + '\')" role="img" aria-label="ARCH Training gym floor"><div class="auth__quote"><span class="label label--red">' + esc(BUSINESS) + '</span><h2 class="mt">Every lead.<br><em>One place.</em></h2><p>Website inquiries from all three gyms, tracked from first message to first workout.</p></div></div>' +
      '<div class="auth__panel"><img class="logo" src="assets/brand/arch-logo-horizontal.webp" alt="' + esc(BUSINESS) + '" width="170" height="44">' +
      '<span class="label label--red">Client Manager' + (DEMO ? ' &nbsp;<span class="tag-demo">Demo</span>' : "") + "</span>";
    if (a.state === "sent") {
      html += '<div class="auth__sent"><div class="mail">' + ic("mail") + '</div><h1>Check your email</h1><p class="muted">If <b style="color:var(--bone)">' + esc(a.email) + "</b> is on the team, a sign-in link is on its way. It works once and expires in 15 minutes. You can close this tab.</p>" +
        (DEMO ? '<div class="auth__note">Demo mode: no email is sent. Continue straight to the sample data.</div><button class="btn btn--lg btn--block" data-act="demo">Continue to the demo</button>' : "") +
        '<button class="btn btn--ghost" data-act="auth-back">Use a different email</button></div>';
    } else {
      html += '<h1 class="mt-1">Sign in</h1><p class="muted" style="max-width:420px">Enter your work email and we\'ll send you a one-time sign-in link. No password needed.</p>' +
        (a.msg ? '<div class="auth__note' + (a.err ? " auth__note--err" : "") + '" role="alert">' + esc(a.msg) + "</div>" : "") +
        '<form id="auth-form" novalidate><label class="field"><span>Email</span><input class="input" type="email" name="email" autocomplete="email" inputmode="email" required value="' + esc(a.email || "") + '"></label>' +
        '<label class="check"><input type="checkbox" name="keep"' + (a.keep ? " checked" : "") + '> Keep me signed in for 30 days</label>' +
        '<button class="btn btn--lg btn--block" type="submit">Email me a sign-in link</button></form>' +
        (DEMO ? '<div class="auth__alt"><p class="muted small" style="margin:0 0 12px">The CRM isn\'t connected yet, so this is a demo with sample data. Nothing you do here is sent anywhere.</p><div class="row"><button class="btn btn--ghost" data-act="demo">Enter the demo</button><button class="btn btn--quiet btn--sm" data-act="demo" data-role="Manager">Enter as a Manager</button></div></div>' : "");
    }
    html += '<p class="auth__foot">Private area for the ' + esc(BUSINESS) + ' team. <a href="/" style="color:var(--muted)">Back to the website</a></p></div></main>';
    app.innerHTML = html;
    var f = $("#auth-form");
    if (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var email = f.email.value.trim(), keep = f.keep.checked;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { S.auth = { state: "form", msg: "Enter a valid email address.", err: true, email: email, keep: keep }; renderAuth(); $("#auth-form input").focus(); return; }
        var btn = f.querySelector("button"); btn.classList.add("is-busy"); btn.textContent = "Sending…";
        rawCall("requestLink", { email: email, keep: keep, origin: location.origin }).then(function (res) {
          if (res && res.ok) { S.auth = { state: "sent", email: email, keep: keep }; }
          else S.auth = { state: "form", msg: (res && res.message) || "Couldn't send the link. Try again.", err: true, email: email, keep: keep };
          renderAuth();
        }).catch(function () { S.auth = { state: "form", msg: "We couldn't reach the server. Check your connection and try again.", err: true, email: email, keep: keep }; renderAuth(); });
      });
      if (!a.email) setTimeout(function () { var i = $("#auth-form input[type=email]"); if (i && window.innerWidth > 980) i.focus(); }, 50);
    }
  }

  /* ---------- app shell ---------- */
  function startApp() {
    renderShell();
    route();
    load(true);
  }

  function load(first) {
    var btn = $("#refresh-btn"); if (btn) btn.classList.add("is-busy");
    return call("list").then(function (res) {
      S.me = res.me; S.records = res.records || []; S.activity = res.activity || []; S.tasks = res.tasks || []; S.team = res.team || []; S.forms = res.forms || {};
      S.loadedAt = now();
      renderSide(); renderContent(); if (S.recordId) renderDrawer();
      if (first) preload();
    }).catch(function (e) { if (S.token) toast("Couldn't load: " + e.message, { error: true, action: "Retry", onAction: function () { load(first); } }); })
      .then(function () { var b = $("#refresh-btn"); if (b) b.classList.remove("is-busy"); });
  }

  function preload() {
    setTimeout(function () {
      if (!S.templates) call("templatesList").then(function (r) { S.templates = r.templates; }).catch(function () {});
      if (!S.analytics[30]) call("analyticsSummary", { days: 30 }).then(function (r) { S.analytics[30] = r; if (S.view === "dashboard" || S.view === "analytics") renderContent(); }).catch(function () {});
      if (isOwner() && !S.settings) call("settingsGet").then(function (r) { S.settings = r.settings; }).catch(function () {});
    }, 300);
  }

  var NAV = [["dashboard", "Dashboard", "dash"], ["records", "Records", "users"], ["pipeline", "Pipeline", "pipe"], ["tasks", "Tasks", "tasks"], ["analytics", "Analytics", "chart"], ["settings", "Settings", "gear"]];
  var TITLES = { dashboard: "Dashboard", records: "Records", pipeline: "Pipeline", tasks: "Tasks", analytics: "Analytics", settings: "Settings" };

  function renderShell() {
    app.innerHTML = '<div class="shell" id="shell"><aside class="side" id="side" aria-label="Main navigation"></aside><div class="scrim" data-act="nav-close"></div>' +
      '<div class="main"><header class="top" id="top">' +
      '<button class="btn btn--quiet btn--icon burger" data-act="nav-open" aria-label="Open menu" aria-controls="side">' + ic("menu") + "</button>" +
      '<h1 id="page-title">Dashboard</h1>' +
      '<div class="top__search" role="search"><label class="sr-only" for="q">Search records</label>' + ic("search") + '<input class="input" id="q" type="search" placeholder="Search name, email, phone, tag…" autocomplete="off"></div>' +
      '<button class="btn btn--quiet btn--icon show-sm" data-act="search-toggle" aria-label="Search">' + ic("search") + "</button>" +
      '<button class="btn btn--quiet btn--icon" id="refresh-btn" data-act="refresh" aria-label="Refresh" title="Refresh">' + ic("refresh") + "</button>" +
      '<button class="btn btn--ghost btn--sm hide-sm" data-act="export" title="Download the records you are viewing as a CSV file">' + ic("download") + "Export CSV</button>" +
      '</header><main class="content" id="content" tabindex="-1"><div class="loading"><div class="spinner" role="img" aria-label="Loading"></div></div></main></div></div>' +
      '<div class="drawer-scrim" id="drawer-scrim" data-act="drawer-close"></div><aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Record details" hidden></aside>';
    renderSide();
    var q = $("#q");
    q.value = S.q;
    q.addEventListener("input", debounce(function () {
      S.q = q.value.trim(); S.page = 0;
      if (S.q && S.view !== "records") { location.hash = "#records"; return; }
      renderContent();
    }, 160));
    q.addEventListener("keydown", function (e) { if (e.key === "Escape") { q.value = ""; S.q = ""; renderContent(); } });
  }

  function renderSide() {
    var side = $("#side"); if (!side) return;
    var newCount = S.records.filter(function (r) { return stageIx(r) === 0; }).length;
    var overdue = S.tasks.filter(function (t) { return !t.done && t.due && t.due < today(); }).length;
    var badges = { records: newCount, tasks: overdue };
    side.innerHTML = '<div class="side__logo"><img src="assets/brand/arch-logo-horizontal.webp" alt="' + esc(BUSINESS) + '" width="122" height="31">' + (DEMO ? '<span class="tag-demo" title="Sample data. Nothing is sent anywhere.">Demo</span>' : "") + "</div>" +
      '<nav class="side__nav">' + NAV.map(function (n) {
        var b = badges[n[0]];
        return '<a href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : "") + ">" + ic(n[2]) + n[1] + (b ? '<span class="badge' + (n[0] === "tasks" ? "" : "") + '" aria-label="' + b + (n[0] === "tasks" ? " overdue" : " new") + '">' + b + "</span>" : "") + "</a>";
      }).join("") + "</nav>" +
      (S.me ? '<div class="side__user"><span class="avatar">' + esc(initials(S.me.name, S.me.email)) + '</span><div class="who"><b title="' + esc(S.me.email) + '">' + esc(S.me.name || S.me.email) + "</b><span>" + esc(S.me.role) + '</span></div><button class="btn btn--quiet btn--icon btn--sm" data-act="signout" aria-label="Sign out" title="Sign out">' + ic("out") + "</button></div>" : "");
  }

  /* ---------- routing ---------- */
  function route() {
    var h = location.hash.replace(/^#/, "");
    var m = h.match(/^r=([\w-]+)/);
    if (m) { openDrawer(m[1]); if (!$("#content .loading") && $("#content").children.length) return; h = S.view; }
    else if (S.recordId) closeDrawer(true);
    var parts = h.split("/"), v = parts[0] || "dashboard";
    if (!TITLES[v]) v = "dashboard";
    var changed = v !== S.view;
    S.view = v; if (v === "settings") S.sub = parts[1] || S.sub || "notifications";
    if (changed) { S.page = 0; S.sel = {}; }
    $("#shell") && $("#shell").classList.remove("nav-open");
    document.title = TITLES[v] + " | Client Manager";
    renderSide(); renderContent();
    if (changed) { window.scrollTo(0, 0); var c = $("#content"); if (c && document.activeElement && document.activeElement.closest && document.activeElement.closest(".side__nav")) c.focus({ preventScroll: true }); }
  }
  window.addEventListener("hashchange", function () { if (/^#login=/.test(location.hash)) { redeem(location.hash.slice(7)); return; } if (S.token) route(); });

  function renderContent() {
    var c = $("#content"); if (!c || !S.token) return;
    $("#page-title").textContent = TITLES[S.view];
    if (!S.loadedAt) return;
    var fn = { dashboard: vDashboard, records: vRecords, pipeline: vPipeline, tasks: vTasks, analytics: vAnalytics, settings: vSettings }[S.view];
    var active = document.activeElement, aid = active && active.id, selStart = active && active.selectionStart;
    chartSlots = {}; chartN = 0;
    c.innerHTML = fn();
    fillCharts();
    if (aid && aid !== "q") { var el = document.getElementById(aid); if (el) { el.focus(); try { if (selStart != null) el.setSelectionRange(selStart, selStart); } catch (e) {} } }
    after[S.view] && after[S.view]();
  }
  var after = {};

  /* ---------- charts ---------- */
  var chartSlots = {}, chartN = 0;
  function chartSlot(series, opts) { var k = "c" + (++chartN); chartSlots[k] = [series, opts]; return '<div class="chart-slot" data-chart="' + k + '"></div>'; }
  function fillCharts() {
    $$(".chart-slot[data-chart]").forEach(function (el) { var c = chartSlots[el.getAttribute("data-chart")]; if (!c) return; el.innerHTML = barChart(c[0], Object.assign({ w: el.clientWidth }, c[1])); });
  }
  var lastW = window.innerWidth;
  window.addEventListener("resize", debounce(function () { if (Math.abs(window.innerWidth - lastW) > 20) { lastW = window.innerWidth; fillCharts(); } }, 150));
  function barChart(series, opts) {
    opts = opts || {};
    var W = Math.max(280, Math.round(opts.w || 760)), H = W < 500 ? 180 : 220, L = 34, B = 26, T = 10, n = series.length;
    var max = Math.max(1, Math.max.apply(null, series.map(function (s) { return s.v; })));
    var step = niceStep(max), top = Math.ceil(max / step) * step;
    var bw = (W - L) / n, out = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(opts.label || "Chart") + '">';
    for (var g = 0; g <= top; g += step) { var y = T + (H - B - T) * (1 - g / top); out += '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + g + "</text>"; }
    series.forEach(function (s, i) {
      var h = (H - B - T) * s.v / top, x = L + i * bw + bw * .16;
      if (opts.line) return;
      out += '<rect class="bar" x="' + x.toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + (bw * .68).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '"><title>' + esc(s.label + ": " + s.v) + "</title></rect>";
    });
    if (opts.line) {
      var pts = series.map(function (s, i) { return [L + i * bw + bw / 2, H - B - (H - B - T) * s.v / top]; });
      out += '<path class="area" d="M' + pts[0][0] + " " + (H - B) + " L" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L") + " L" + pts[pts.length - 1][0] + " " + (H - B) + 'Z"/>';
      out += '<path class="line" d="M' + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" L") + '"/>';
      series.forEach(function (s, i) { out += '<rect x="' + (L + i * bw) + '" y="' + T + '" width="' + bw + '" height="' + (H - B - T) + '" fill="transparent"><title>' + esc(s.label + ": " + s.v) + "</title></rect>"; });
    }
    var every = Math.ceil(n / Math.max(3, Math.floor(W / 110)));
    series.forEach(function (s, i) { if (i % every === 0 || i === n - 1 && n < 12) out += '<text x="' + (L + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(s.short || s.label) + "</text>"; });
    return out + "</svg>";
  }
  function niceStep(max) { var raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p; return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p); }
  function hbars(items, fmt) {
    if (!items || !items.length) return '<p class="muted small" style="margin:0">No data yet.</p>';
    var max = Math.max.apply(null, items.map(function (x) { return x.value; })) || 1;
    return '<div class="hbars">' + items.map(function (x) { return '<div class="hbar"><span title="' + esc(x.label) + '">' + esc(x.label) + "</span><b>" + (fmt ? fmt(x.value) : x.value.toLocaleString()) + '</b><i style="--w:' + (100 * x.value / max).toFixed(1) + '%"></i></div>'; }).join("") + "</div>";
  }

  /* ---------- Dashboard ---------- */
  function vDashboard() {
    var t = now(), D = 86400000;
    var last7 = S.records.filter(function (r) { return ts(r.createdAt) > t - 7 * D; }).length;
    var prev7 = S.records.filter(function (r) { var x = ts(r.createdAt); return x > t - 14 * D && x <= t - 7 * D; }).length;
    var waiting = S.records.filter(function (r) { return stageIx(r) === 0; });
    var won30 = S.records.filter(function (r) { return stageIx(r) === 3 && ts(r.statusAt) > t - 30 * D; }).length;
    var rec30 = S.records.filter(function (r) { return ts(r.createdAt) > t - 30 * D; });
    var rep = rec30.filter(function (r) { return r.firstContactedAt; });
    var avg = rep.length ? rep.reduce(function (a, r) { return a + ts(r.firstContactedAt) - ts(r.createdAt); }, 0) / rep.length / 3600000 : null;
    var overdue = S.tasks.filter(function (x) { return !x.done && x.due && x.due < today(); });
    var delta = last7 - prev7;
    var an = S.analytics[30];
    var kpis = '<div class="kpis">' +
      '<a class="kpi kpi--accent" href="#records" data-act="set-view" data-v="all"><span class="label">New this week</span><b>' + last7 + '</b><span class="delta ' + (delta > 0 ? "up" : delta < 0 ? "down" : "") + '">' + (delta === 0 ? "Same as last week" : (delta > 0 ? "▲ " : "▼ ") + Math.abs(delta) + " vs last week") + "</span></a>" +
      '<a class="kpi" href="#records" data-act="set-view" data-v="new"><span class="label">Waiting for a reply</span><b>' + waiting.length + '</b><span class="delta">' + waiting.filter(function (r) { return ts(r.createdAt) < t - D; }).length + " older than a day</span></a>" +
      '<a class="kpi" href="#records" data-act="set-view" data-v="won"><span class="label">Won · 30 days</span><b>' + won30 + '</b><span class="delta">Joined, enrolled, signed or hired</span></a>' +
      '<div class="kpi"><span class="label">Avg first reply · 30 days</span><b>' + hours(avg) + '</b><span class="delta">' + rep.length + " of " + rec30.length + " contacted</span></div>" +
      '<a class="kpi" href="#analytics"><span class="label">Website visits · 30 days</span><b>' + (an ? an.site.sessions.toLocaleString() : "—") + '</b><span class="delta">' + (an ? an.site.calls + " phone taps" : "Loading…") + "</span></a></div>";
    var days = []; for (var i = 29; i >= 0; i--) { var k = dayKey(t - i * D); days.push({ k: k, v: 0, label: shortDay(k), short: shortDay(k) }); }
    var ix = {}; days.forEach(function (d, j) { ix[d.k] = j; });
    S.records.forEach(function (r) { var k = dayKey(ts(r.createdAt)); if (ix[k] != null) days[ix[k]].v++; });
    var chart = '<section class="panel"><div class="panel__head"><h2>Submissions · last 30 days</h2><span class="spacer"></span><span class="muted small">' + rec30.length + " total</span></div><div class=\"panel__body\">" + chartSlot(days, { label: "Form submissions per day for the last 30 days" }) + "</div></section>";
    // needs attention
    var att = [];
    waiting.filter(function (r) { return ts(r.createdAt) < t - D; }).sort(function (a, b) { return ts(a.createdAt) - ts(b.createdAt); }).slice(0, 6).forEach(function (r) { att.push({ href: "#r=" + r.id, dot: "", t: r.name, s: "Waiting " + waited(r.createdAt) + " · " + r.formLabel }); });
    overdue.slice(0, 4).forEach(function (x) { var r = recById(x.recordId); att.push({ href: r ? "#r=" + r.id : "#tasks", dot: "dot--amber", t: x.title, s: "Task overdue since " + shortDay(x.due) + (x.assignee ? " · " + memberName(x.assignee) : "") }); });
    S.records.filter(function (r) { return r.duplicateOf && stageIx(r) === 0 && recById(r.duplicateOf); }).slice(0, 3).forEach(function (r) { att.push({ href: "#r=" + r.id, dot: "dot--grey", t: r.name, s: "Possible duplicate · " + r.formLabel }); });
    var attention = '<section class="panel"><div class="panel__head"><h2>Needs attention</h2><span class="spacer"></span>' + (att.length ? '<span class="badge">' + att.length + "</span>" : "") + "</div>" +
      (att.length ? '<div class="list">' + att.map(function (a) { return '<a class="item" href="' + a.href + '"><span class="dot ' + a.dot + '"></span><span class="t"><b>' + esc(a.t) + "</b><span>" + esc(a.s) + "</span></span></a>"; }).join("") + "</div>"
        : '<div class="empty"><b>All caught up</b>No overdue replies or tasks.</div>') + "</section>";
    // recent activity
    var acts = S.activity.slice().sort(function (a, b) { return ts(b.at) - ts(a.at); }).slice(0, 8);
    var recent = '<section class="panel"><div class="panel__head"><h2>Recent activity</h2></div>' + (acts.length ? '<div class="list">' + acts.map(function (x) {
      var r = recById(x.recordId);
      return '<a class="item" href="' + (r ? "#r=" + r.id : "#records") + '"><span class="avatar avatar--sm">' + esc(x.by === "website" ? "W" : initials(memberName(x.by), x.by)) + '</span><span class="t"><b>' + esc(r ? r.name : "Record removed") + "</b><span>" + esc(x.text) + " · " + esc(ago(x.at)) + "</span></span></a>";
    }).join("") + "</div>" : '<div class="empty">No activity yet.</div>') + "</section>";
    var byForm = {}; rec30.forEach(function (r) { byForm[r.formLabel] = (byForm[r.formLabel] || 0) + 1; });
    var forms = '<section class="panel"><div class="panel__head"><h2>By form · 30 days</h2></div><div class="panel__body">' + hbars(Object.keys(byForm).map(function (k) { return { label: k, value: byForm[k] }; }).sort(function (a, b) { return b.value - a.value; }).slice(0, 8)) + "</div></section>";
    var hello = '<div class="row"><div><span class="label label--red">' + new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) + '</span><h2 style="font-size:34px;margin-top:6px">Hi ' + esc(firstName(S.me && S.me.name) || "there") + "</h2></div></div>";
    return hello + kpis + '<div class="cols cols--dash"><div class="stack">' + chart + recent + '</div><div class="stack">' + attention + forms + "</div></div>";
  }

  /* ---------- Records ---------- */
  var VIEWS = [["all", "All"], ["new", "New"], ["mine", "Mine"], ["unassigned", "Unassigned"], ["duplicates", "Duplicates"], ["won", "Won"], ["closed", "Closed"]];
  function inView(r, v) {
    var i = stageIx(r);
    switch (v) {
      case "new": return i === 0;
      case "mine": return r.assignee === (S.me && S.me.email);
      case "unassigned": return !r.assignee && i < 4;
      case "duplicates": return !!r.duplicateOf;
      case "won": return i === 3;
      case "closed": return i === 4;
    }
    return true;
  }
  function matchQ(r, q) {
    if (!q) return true;
    q = q.toLowerCase();
    var hay = [r.name, r.email, r.phone, r.interest, r.message, r.tags, r.formLabel, r.status, r.business_name, r.location].join(" ").toLowerCase();
    var digits = q.replace(/\D/g, "");
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; }) || (digits.length >= 4 && String(r.phone).replace(/\D/g, "").indexOf(digits) > -1);
  }
  function filtered() {
    var f = S.f, t = now(), days = { "7": 7, "30": 30, "90": 90, "365": 365 }[f.range];
    var list = S.records.filter(function (r) {
      if (!inView(r, f.view)) return false;
      if (f.form && r.form !== f.form) return false;
      if (f.stage !== "" && String(stageIx(r)) !== f.stage) return false;
      if (f.assignee === "_none" ? !!r.assignee : f.assignee && r.assignee !== f.assignee) return false;
      if (days && ts(r.createdAt) < t - days * 86400000) return false;
      if (f.tag && tagsOf(r).indexOf(f.tag) < 0) return false;
      return matchQ(r, S.q);
    });
    var k = S.sort.k, d = S.sort.d;
    list.sort(function (a, b) {
      var x, y;
      if (k === "status") { x = stageIx(a); y = stageIx(b); }
      else if (k === "assignee") { x = memberName(a.assignee).toLowerCase(); y = memberName(b.assignee).toLowerCase(); }
      else { x = String(a[k] || "").toLowerCase(); y = String(b[k] || "").toLowerCase(); }
      return x < y ? -d : x > y ? d : 0;
    });
    return list;
  }
  function stagePill(r) { var i = stageIx(r); return '<span class="pill pill--s' + i + '">' + esc(r.status || stagesOf(r)[0]) + "</span>"; }
  function teamOptions(sel, withNone, noneLabel) {
    return (withNone ? '<option value="">' + esc(noneLabel || "Unassigned") + "</option>" : "") + S.team.filter(function (m) { return m.active || m.email === sel; }).map(function (m) { return '<option value="' + esc(m.email) + '"' + (m.email === sel ? " selected" : "") + ">" + esc(m.name || m.email) + "</option>"; }).join("");
  }
  function allTags() { var o = {}; S.records.forEach(function (r) { tagsOf(r).forEach(function (t) { o[t] = 1; }); }); return Object.keys(o).sort(); }

  function vRecords() {
    var f = S.f, list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    if (S.page >= pages) S.page = pages - 1;
    var rows = list.slice(S.page * PER_PAGE, (S.page + 1) * PER_PAGE);
    var counts = {}; VIEWS.forEach(function (v) { counts[v[0]] = S.records.filter(function (r) { return inView(r, v[0]); }).length; });
    var views = '<div class="views" role="group" aria-label="Saved views">' + VIEWS.map(function (v) { return '<button type="button" data-act="set-view" data-v="' + v[0] + '" aria-pressed="' + (f.view === v[0]) + '">' + v[1] + '<span class="n">' + counts[v[0]] + "</span></button>"; }).join("") + "</div>";
    var filters = '<div class="filters">' +
      sel("f-form", "Form", '<option value="">All forms</option>' + Object.keys(S.forms).map(function (k) { return '<option value="' + k + '"' + (f.form === k ? " selected" : "") + ">" + esc(S.forms[k].label) + "</option>"; }).join("")) +
      sel("f-stage", "Stage", '<option value="">Any stage</option>' + GENERIC.map(function (g, i) { return '<option value="' + i + '"' + (f.stage === String(i) ? " selected" : "") + ">" + g + "</option>"; }).join("")) +
      sel("f-assignee", "Assigned to", '<option value="">Anyone</option><option value="_none"' + (f.assignee === "_none" ? " selected" : "") + ">Unassigned</option>" + teamOptions(f.assignee, false)) +
      sel("f-range", "Received", [["all", "Any time"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "Last 12 months"]].map(function (o) { return '<option value="' + o[0] + '"' + (f.range === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("")) +
      sel("f-tag", "Tag", '<option value="">Any tag</option>' + allTags().map(function (t) { return '<option' + (f.tag === t ? " selected" : "") + ">" + esc(t) + "</option>"; }).join("")) +
      '<button class="btn btn--quiet" data-act="clear-filters"' + (f.form || f.stage || f.assignee || f.range !== "all" || f.tag || S.q ? "" : " hidden") + ">Clear</button></div>";
    var nSel = Object.keys(S.sel).filter(function (k) { return S.sel[k]; }).length;
    var allOn = rows.length && rows.every(function (r) { return S.sel[r.id]; });
    function th(k, label) { var on = S.sort.k === k; return "<th" + (on ? ' aria-sort="' + (S.sort.d > 0 ? "ascending" : "descending") + '"' : "") + '><button type="button" data-act="sort" data-k="' + k + '">' + label + (on ? (S.sort.d > 0 ? " ↑" : " ↓") : "") + "</button></th>"; }
    var table = list.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th class="c-check"><label class="check"><input type="checkbox" data-act="sel-all"' + (allOn ? " checked" : "") + ' aria-label="Select all on this page"></label></th>' +
      th("name", "Name") + th("form", "Form") + th("interest", "Interest") + th("status", "Stage") + th("assignee", "Assigned") + th("source", "Source") + th("createdAt", "Received") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return '<tr data-id="' + r.id + '"' + (S.sel[r.id] ? ' class="is-sel"' : "") + '><td class="c-check"><label class="check"><input type="checkbox" data-act="sel" data-id="' + r.id + '"' + (S.sel[r.id] ? " checked" : "") + ' aria-label="Select ' + esc(r.name) + '"></label></td>' +
          '<td class="name"><b>' + esc(r.name) + (ts(r.createdAt) > now() - 86400000 && stageIx(r) === 0 ? '<span class="flag flag--new">New</span>' : "") + (r.duplicateOf ? '<span class="flag">Duplicate?</span>' : "") + "</b><span>" + esc(r.email || r.phone) + "</span></td>" +
          '<td class="ellip">' + esc(r.formLabel) + '</td><td class="ellip">' + esc(r.interest) + "</td><td>" + stagePill(r) + '</td><td class="nowrap">' + (r.assignee ? esc(memberName(r.assignee)) : '<span class="dim">—</span>') + '</td><td class="nowrap">' + esc(r.source) + '</td><td class="nowrap" title="' + esc(fullDate(r.createdAt)) + '">' + esc(ago(r.createdAt)) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="cards">' + rows.map(function (r) {
        return '<div class="rcard" data-id="' + r.id + '"><input type="checkbox" data-act="sel" data-id="' + r.id + '"' + (S.sel[r.id] ? " checked" : "") + ' aria-label="Select ' + esc(r.name) + '"><b>' + esc(r.name) + (r.duplicateOf ? '<span class="flag">Duplicate?</span>' : "") + '</b><span class="meta">' + esc(r.formLabel) + (r.interest && r.interest !== r.formLabel ? " · " + esc(r.interest) : "") + '</span><span class="row">' + stagePill(r) + '<span class="meta">' + esc(ago(r.createdAt)) + (r.assignee ? " · " + esc(memberName(r.assignee)) : "") + "</span></span></div>";
      }).join("") + "</div>" +
      '<div class="pager"><span>' + (S.page * PER_PAGE + 1) + "–" + (S.page * PER_PAGE + rows.length) + " of " + list.length + '</span><button class="btn btn--ghost btn--sm" data-act="page" data-d="-1"' + (S.page ? "" : " disabled") + ">Prev</button><button class=\"btn btn--ghost btn--sm\" data-act=\"page\" data-d=\"1\"" + (S.page < pages - 1 ? "" : " disabled") + ">Next</button></div>"
      : '<div class="empty"><b>No records here</b>' + (S.records.length ? "Try another view or clear the filters." : "Website form submissions will appear here.") + "</div>";
    var bulk = nSel ? '<div class="bulk" role="region" aria-label="Bulk actions"><b>' + nSel + " selected</b>" +
      '<select class="select select--sm" style="width:auto" data-change="bulk-stage" aria-label="Move selected to stage"><option value="">Move to…</option>' + GENERIC.map(function (g, i) { return '<option value="' + i + '">' + g + "</option>"; }).join("") + "</select>" +
      '<select class="select select--sm" style="width:auto" data-change="bulk-assign" aria-label="Assign selected"><option value="">Assign to…</option><option value="_none">Unassigned</option>' + teamOptions("", false) + "</select>" +
      '<button class="btn btn--ghost btn--sm" data-act="bulk-tag">' + ic("tag") + "Tag</button>" +
      (isOwner() ? '<button class="btn btn--danger btn--sm" data-act="bulk-delete">' + ic("trash") + "Delete</button>" : "") +
      '<span class="spacer"></span><button class="btn btn--quiet btn--sm" data-act="sel-none">Clear selection</button></div>' : "";
    return '<div class="toolbar">' + views + '<span class="spacer"></span><button class="btn btn--ghost btn--sm show-sm" data-act="export">' + ic("download") + "CSV</button></div>" + filters +
      '<section class="panel">' + table + "</section>" + bulk;
  }
  function sel(id, label, opts) { return '<label class="field"><span>' + label + '</span><select class="select select--sm" id="' + id + '" data-change="filter" data-k="' + id.slice(2) + '">' + opts + "</select></label>"; }

  /* ---------- optimistic record updates ---------- */
  function localActivity(id, type, text) { S.activity.push({ id: "local" + Math.random().toString(36).slice(2), recordId: id, at: new Date().toISOString(), by: S.me.email, type: type, text: text }); }
  function patchRecord(id, patch, opts) {
    opts = opts || {};
    var r = recById(id); if (!r) return Promise.resolve();
    var before = clone(r), actBefore = S.activity.length, st = stagesOf(r);
    if (patch.status != null && patch.status !== r.status) { localActivity(id, "stage", "Stage: " + r.status + " → " + patch.status); if (!r.firstContactedAt && st.indexOf(patch.status) > 0) r.firstContactedAt = new Date().toISOString(); r.status = patch.status; r.statusAt = new Date().toISOString(); }
    if (patch.assignee != null && patch.assignee !== r.assignee) { localActivity(id, "assign", patch.assignee ? "Assigned to " + patch.assignee : "Unassigned"); r.assignee = patch.assignee; }
    if (patch.tags != null && patch.tags !== r.tags) { localActivity(id, "tags", "Tags: " + (patch.tags || "none")); r.tags = patch.tags; }
    if (patch.duplicateOf != null && patch.duplicateOf !== r.duplicateOf) { localActivity(id, "duplicate", patch.duplicateOf ? "Marked as duplicate" : "Marked as not a duplicate"); r.duplicateOf = patch.duplicateOf; }
    if (patch.emailed) { localActivity(id, "email", "Emailed" + (patch.emailed.template ? ' using "' + patch.emailed.template + '"' : "") + (patch.emailed.subject ? ": " + patch.emailed.subject : "")); if (!r.firstContactedAt) r.firstContactedAt = new Date().toISOString(); if (stageIx(r) === 0) { localActivity(id, "stage", "Stage: " + r.status + " → " + st[1]); r.status = st[1]; r.statusAt = new Date().toISOString(); } }
    if (patch.note) localActivity(id, "note", patch.note);
    refreshViews();
    return call("update", Object.assign({ id: id }, patch)).then(function (res) {
      var ix = S.records.indexOf(r); if (ix > -1 && res.record) { Object.assign(r, res.record); }
      if (opts.ok) toast(opts.ok);
      refreshViews();
    }).catch(function (e) {
      Object.keys(r).forEach(function (k) { delete r[k]; }); Object.assign(r, before); S.activity.length = actBefore;
      refreshViews(); toast("Couldn't save: " + e.message, { error: true });
    });
  }
  function refreshViews() { renderSide(); if (S.view !== "settings") renderContent(); if (S.recordId) renderDrawer(); }

  /* ---------- drawer ---------- */
  var LABELS = { lift_45: "Can lift 45+ lbs", why_arch: "Why ARCH", first_90_days: "First 90 days plan", currently_working_out: "Currently working out", worked_with_trainer: "Worked with a trainer before", trainer_preference: "Trainer preference", people_skills: "People skills", parent_membership: "Parent is a member", child_ages: "Child's age(s)", age_group: "Age group", business_name: "Business", years_experience: "Years of experience", boxing_experience: "Boxing experience", days_available: "Days available", opening_shifts: "Opening shifts", closing_shifts: "Closing shifts", start_date: "Can start", interested_in: "Interested in", training_goal: "Training goal", member: "Current member" };
  var SKIP = ["id", "createdAt", "form", "formLabel", "status", "assignee", "tags", "name", "first_name", "last_name", "email", "phone", "interest", "contact", "message", "source", "page", "landing", "referrer", "utm_source", "utm_medium", "utm_campaign", "duplicateOf", "statusAt", "firstContactedAt", "notes", "resume_url", "submittedAt", "origin", "form_name", "form_label", "parent_first_name", "parent_last_name", "website"];
  function lab(k) { return LABELS[k] || k.replace(/_/g, " ").replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  function fillTpl(s, r) {
    return String(s || "").replace(/\{\{\s*(\w+)\s*\}\}/g, function (m, k) {
      return { firstName: r.first_name || firstName(r.name), name: r.name, business: BUSINESS, phone: PHONE, interest: r.interest || "", myName: S.me ? S.me.name || "" : "", location: r.location || "" }[k] != null
        ? { firstName: r.first_name || firstName(r.name), name: r.name, business: BUSINESS, phone: PHONE, interest: r.interest || "", myName: S.me ? S.me.name || "" : "", location: r.location || "" }[k] : m;
    });
  }
  var drawerState = { tpl: "" };
  function openDrawer(id) {
    var d = $("#drawer"); if (!d) return;
    if (S.recordId !== id) drawerState = { tpl: "" };
    S.recordId = id; d.hidden = false;
    renderDrawer();
    requestAnimationFrame(function () { d.classList.add("is-on"); $("#drawer-scrim").classList.add("is-on"); var c = $(".drawer [data-act=drawer-close]"); if (c) c.focus({ preventScroll: true }); });
    document.body.style.overflow = "hidden";
  }
  function closeDrawer(silent) {
    var d = $("#drawer"); S.recordId = null; document.body.style.overflow = "";
    if (d) { d.classList.remove("is-on"); $("#drawer-scrim").classList.remove("is-on"); setTimeout(function () { if (!S.recordId) { d.hidden = true; d.innerHTML = ""; } }, 230); }
    if (!silent && /^#r=/.test(location.hash)) history.replaceState(null, "", "#" + (S.view === "settings" ? "settings/" + S.sub : S.view));
  }
  function renderDrawer() {
    var d = $("#drawer"); if (!d || !S.recordId) return;
    var r = recById(S.recordId);
    var body = $(".drawer__body", d), scroll = body ? body.scrollTop : 0;
    var ae = document.activeElement, aeId = ae && d.contains(ae) ? ae.id : null;
    if (!r) {
      d.innerHTML = '<div class="drawer__head"><div class="row"><span class="label">Record</span><span class="spacer"></span><button class="btn btn--quiet btn--icon" data-act="drawer-close" aria-label="Close">' + ic("x") + '</button></div></div><div class="drawer__body">' +
        (S.loadedAt ? '<div class="empty"><b>Record not found</b>It may have been merged or deleted.</div>' : '<div class="loading"><div class="spinner"></div></div>') + "</div>";
      return;
    }
    var st = stagesOf(r), si = stageIx(r);
    var orig = r.duplicateOf ? recById(r.duplicateOf) : null;
    var acts = S.activity.filter(function (a) { return a.recordId === r.id; }).sort(function (a, b) { return ts(b.at) - ts(a.at); });
    var tasks = S.tasks.filter(function (t) { return t.recordId === r.id; });
    var extras = Object.keys(r).filter(function (k) { return SKIP.indexOf(k) < 0 && r[k] !== "" && r[k] != null; });
    var tpls = S.templates || [];
    var tpl = tpls.filter(function (t) { return t.id === drawerState.tpl; })[0];
    var html = '<div class="drawer__head"><div class="row drawer__top"><span class="label label--red">' + esc(r.formLabel) + '</span><span class="dim small hide-xs">' + esc(fullDate(r.createdAt)) + '</span><span class="spacer"></span><button class="btn btn--quiet btn--icon" data-act="drawer-close" aria-label="Close">' + ic("x") + "</button></div>" +
      '<h2 id="drawer-title">' + esc(r.name) + "</h2>" +
      '<div class="row">' + (r.phone ? '<a class="btn btn--ghost btn--sm" href="tel:' + esc(String(r.phone).replace(/[^\d+]/g, "")) + '">' + ic("phone") + esc(r.phone) + "</a>" : "") +
      (r.email ? '<a class="btn btn--ghost btn--sm" href="mailto:' + esc(r.email) + '">' + ic("mail") + "Email</a><button class=\"btn btn--quiet btn--sm\" data-act=\"copy\" data-v=\"" + esc(r.email) + '" title="Copy email">' + ic("copy") + '<span class="sr-only">Copy email</span>' + esc(r.email) + "</button>" : "") + "</div></div>";
    html += '<div class="drawer__body">';
    if (orig) html += '<div class="banner">' + ic("flag") + "<span>Possible duplicate of <b>" + esc(orig.name) + "</b>'s " + esc(ago(orig.createdAt)) + ' submission.</span><span class="spacer"></span><a class="btn btn--ghost btn--sm" href="#r=' + orig.id + '">Open original</a><button class="btn btn--sm" data-act="merge">' + ic("merge") + 'Merge</button><button class="btn btn--quiet btn--sm" data-act="not-dup">Not a duplicate</button></div>';
    else if (r.duplicateOf) html += '<div class="banner">Marked as a repeat submission. <button class="btn btn--quiet btn--sm" data-act="not-dup">Not a duplicate</button></div>';
    html += '<section aria-labelledby="h-stage"><h3 id="h-stage">Stage</h3><div class="stepper">' + st.map(function (s, i) {
      return '<button type="button" data-act="stage" data-v="' + esc(s) + '" class="' + (i < si && si < 4 ? "is-done " : "") + (i === si ? "is-cur " : "") + (i === 4 ? "is-closed" : "") + '" aria-pressed="' + (i === si) + '">' + esc(s) + "</button>";
    }).join("") + "</div></section>";
    html += '<section><div class="grid2"><label class="field"><span>Assigned to</span><select class="select" id="d-assign" data-change="assign">' + teamOptions(r.assignee, true) + "</select></label>" +
      '<div class="field"><span>Tags</span><div class="row" style="gap:6px">' + tagsOf(r).map(function (t) { return '<span class="chip">' + esc(t) + '<button type="button" data-act="tag-remove" data-v="' + esc(t) + '" aria-label="Remove tag ' + esc(t) + '">' + ic("x") + "</button></span>"; }).join("") +
      '<form data-form="tag-add" class="row" style="gap:6px;flex:1;min-width:140px"><input class="input input--sm" id="d-tag" placeholder="Add tag" list="d-tags" maxlength="40" style="flex:1"><datalist id="d-tags">' + allTags().map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("") + "</datalist></form></div></div></div></section>";
    if (r.email) {
      html += '<section aria-labelledby="h-reply"><h3 id="h-reply">Reply</h3><select class="select" id="d-tpl" data-change="tpl" aria-label="Reply template"><option value="">' + (S.templates ? "Choose a reply template…" : "Loading templates…") + "</option>" + tpls.map(function (t) { return '<option value="' + t.id + '"' + (t.id === drawerState.tpl ? " selected" : "") + ">" + esc(t.name) + "</option>"; }).join("") + "</select>";
      if (tpl) {
        var subj = fillTpl(tpl.subject, r), bod = fillTpl(tpl.body, r);
        html += '<div class="tpl-preview"><b style="color:var(--bone)">' + esc(subj) + "</b>\n\n" + esc(bod) + '</div><div class="row"><a class="btn" data-act="send-tpl" href="mailto:' + esc(r.email) + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(bod) + '">' + ic("mail") + 'Open in email</a><button class="btn btn--ghost" data-act="copy" data-v="' + esc(bod) + '">' + ic("copy") + "Copy text</button></div><p class=\"small dim\" style=\"margin:0\">Opening the email logs it on this record" + (si === 0 ? " and moves it to “" + esc(st[1]) + "”" : "") + ".</p>";
      }
      html += "</section>";
    }
    html += '<section aria-labelledby="h-det"><h3 id="h-det">Details</h3><dl class="dl">' +
      (r.email ? "<dt>Email</dt><dd>" + esc(r.email) + "</dd>" : "") + (r.phone ? "<dt>Phone</dt><dd>" + esc(r.phone) + "</dd>" : "") +
      (r.interest ? "<dt>Interest</dt><dd>" + esc(r.interest) + "</dd>" : "") +
      extras.map(function (k) { return "<dt>" + esc(lab(k)) + "</dt><dd>" + esc(r[k]) + "</dd>"; }).join("") +
      (r.message && extras.every(function (k) { return r[k] !== r.message; }) ? "<dt>Message</dt><dd>" + esc(r.message) + "</dd>" : "") +
      (r.resume_url ? '<dt>Résumé</dt><dd><a href="' + esc(r.resume_url) + '" target="_blank" rel="noopener">Open in Google Drive ' + ic("ext", "small") + "</a></dd>" : "") +
      "</dl></section>";
    html += '<section aria-labelledby="h-src"><h3 id="h-src">Where they came from</h3><dl class="dl"><dt>Source</dt><dd>' + esc(r.source || "Direct") + "</dd>" + (r.page ? "<dt>Form page</dt><dd>" + esc(r.page) + "</dd>" : "") + (r.landing ? "<dt>First page</dt><dd>" + esc(r.landing) + "</dd>" : "") + (r.referrer ? "<dt>Referrer</dt><dd>" + esc(r.referrer) + "</dd>" : "") +
      (r.utm_campaign || r.utm_source ? "<dt>Campaign</dt><dd>" + esc([r.utm_source, r.utm_medium, r.utm_campaign].filter(Boolean).join(" / ")) + "</dd>" : "") + "</dl></section>";
    html += '<section aria-labelledby="h-tasks"><h3 id="h-tasks">Tasks</h3>' + (tasks.length ? '<div class="tasklist">' + tasks.map(taskRow).join("") + "</div>" : "") +
      '<form class="row" data-form="task-add" style="gap:8px"><input class="input" id="d-task" placeholder="Add a follow-up task" maxlength="200" style="flex:2;min-width:160px" required><input class="input" type="date" id="d-due" style="flex:1;min-width:140px" aria-label="Due date" value="' + esc(dayKey(now() + 86400000)) + '"><button class="btn btn--ghost" type="submit">' + ic("plus") + "Add</button></form></section>";
    html += '<section aria-labelledby="h-notes"><h3 id="h-notes">Notes &amp; history</h3><form data-form="note" class="stack" style="gap:8px"><label class="sr-only" for="d-note">Add a note</label><textarea class="textarea" id="d-note" placeholder="Add a note: a call, a visit, anything the team should know" maxlength="4000"></textarea><div class="row"><span class="spacer"></span><button class="btn btn--ghost btn--sm" type="submit">' + ic("note") + "Add note</button></div></form>" +
      '<div class="timeline">' + acts.map(function (a) {
        var icn = { note: "note", email: "mail", stage: "stage", assign: "user", tags: "tag", created: "plus", merge: "merge", task: "tasks", duplicate: "flag" }[a.type] || "note";
        return '<div class="tl ' + esc(a.type) + '"><i>' + ic(icn) + "</i><div><p>" + esc(a.text) + "</p><span>" + esc(memberName(a.by)) + " · " + esc(fullDate(a.at)) + "</span></div></div>";
      }).join("") + "</div></section>";
    if (isOwner()) html += '<section><div class="row"><span class="spacer"></span><button class="btn btn--danger btn--sm" data-act="delete-record">' + ic("trash") + "Delete record</button></div></section>";
    html += "</div>";
    d.setAttribute("aria-labelledby", "drawer-title");
    d.innerHTML = html;
    var nb = $(".drawer__body", d); if (nb) nb.scrollTop = scroll;
    if (aeId) { var el = document.getElementById(aeId); if (el) el.focus({ preventScroll: true }); }
  }
  function taskRow(t) {
    var late = !t.done && t.due && t.due < today(), r = t.recordId ? recById(t.recordId) : null;
    return '<div class="task' + (t.done ? " is-done" : "") + '"><input type="checkbox" data-act="task-done" data-id="' + t.id + '"' + (t.done ? " checked" : "") + ' aria-label="Mark ' + esc(t.title) + ' done"><div class="t"><b>' + esc(t.title) + "</b><span" + (late ? ' class="late"' : "") + ">" + (t.due ? (late ? "Overdue · " : "Due ") + esc(shortDay(t.due)) : "No due date") + (t.assignee ? " · " + esc(memberName(t.assignee)) : "") + "</span>" +
      (r && S.recordId !== r.id ? ' <span>· <a href="#r=' + r.id + '">' + esc(r.name) + "</a></span>" : "") + '</div><button class="btn btn--quiet btn--icon btn--sm" data-act="task-remove" data-id="' + t.id + '" aria-label="Delete task ' + esc(t.title) + '">' + ic("x") + "</button></div>";
  }

  /* ---------- Pipeline ---------- */
  function vPipeline() {
    var groupForms = Object.keys(S.forms).filter(function (k) { return S.forms[k].group === S.pipe; });
    var stages = groupForms.length ? S.forms[groupForms[0]].stages : GENERIC;
    var recs = S.records.filter(function (r) { return groupForms.indexOf(r.form) > -1 && matchQ(r, S.q); });
    var tabs = '<div class="views" role="group" aria-label="Pipeline">' + GROUPS.map(function (g) {
      var n = S.records.filter(function (r) { return S.forms[r.form] && S.forms[r.form].group === g[0] && stageIx(r) < 3; }).length;
      return '<button type="button" data-act="pipe" data-v="' + g[0] + '" aria-pressed="' + (S.pipe === g[0]) + '">' + g[1] + '<span class="n">' + n + "</span></button>";
    }).join("") + "</div>";
    var cols = stages.map(function (s, i) {
      var items = recs.filter(function (r) { return stageIx(r) === i; }).sort(function (a, b) { return ts(b.statusAt || b.createdAt) - ts(a.statusAt || a.createdAt); });
      var shown = i === 4 ? items.slice(0, 20) : items;
      return '<section class="col" data-i="' + i + '" data-stage="' + i + '" aria-label="' + esc(s) + '"><div class="col__head"><h3>' + esc(s) + '</h3><span class="spacer"></span><span class="badge badge--grey">' + items.length + '</span></div><div class="col__body">' +
        shown.map(function (r) {
          var rs = stagesOf(r);
          return '<article class="kcard" draggable="true" data-id="' + r.id + '" tabindex="0" aria-label="' + esc(r.name) + '"><b>' + esc(r.name) + "</b><span>" + esc(r.interest || r.formLabel) + '</span><div class="row"><span class="dim small">' + esc(ago(r.createdAt)) + "</span>" + (r.assignee ? '<span class="avatar avatar--sm" title="' + esc(memberName(r.assignee)) + '">' + esc(initials(memberName(r.assignee))) + "</span>" : "") + "</div>" +
            '<select class="select" data-change="card-stage" data-id="' + r.id + '" aria-label="Move ' + esc(r.name) + '">' + rs.map(function (x, j) { return '<option value="' + esc(x) + '"' + (j === i ? " selected" : "") + ">" + (j === i ? "Stage: " : "Move to ") + esc(x) + "</option>"; }).join("") + "</select></article>";
        }).join("") + (items.length > shown.length ? '<a class="small muted" href="#records" data-act="set-view" data-v="closed" style="padding:4px 2px">+' + (items.length - shown.length) + " more in Records</a>" : "") +
        (!items.length ? '<p class="dim small" style="margin:6px 2px">Nothing here.</p>' : "") + "</div></section>";
    }).join("");
    return '<div class="toolbar">' + tabs + '<span class="spacer"></span><span class="muted small hide-sm">Drag a card to change its stage.</span></div><div class="board" id="board">' + cols + "</div>";
  }
  after.pipeline = function () {
    var board = $("#board"); if (!board) return;
    var dragId = null;
    board.addEventListener("dragstart", function (e) { var c = e.target.closest(".kcard"); if (!c) return; dragId = c.getAttribute("data-id"); c.classList.add("is-drag"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch (er) {} });
    board.addEventListener("dragend", function (e) { var c = e.target.closest(".kcard"); if (c) c.classList.remove("is-drag"); $$(".col.is-over").forEach(function (x) { x.classList.remove("is-over"); }); });
    board.addEventListener("dragover", function (e) { var col = e.target.closest(".col"); if (!col || !dragId) return; e.preventDefault(); $$(".col.is-over").forEach(function (x) { if (x !== col) x.classList.remove("is-over"); }); col.classList.add("is-over"); });
    board.addEventListener("drop", function (e) {
      var col = e.target.closest(".col"); if (!col || !dragId) return; e.preventDefault();
      var r = recById(dragId), i = +col.getAttribute("data-stage"); dragId = null;
      if (r && stageIx(r) !== i) patchRecord(r.id, { status: stagesOf(r)[i] }, { ok: r.name + " moved to " + stagesOf(r)[i] });
    });
  };

  /* ---------- Tasks ---------- */
  function vTasks() {
    var mine = S.me && S.me.email, td = today();
    var F = [["open", "Open"], ["overdue", "Overdue"], ["mine", "Mine"], ["done", "Done"], ["all", "All"]];
    var test = { open: function (t) { return !t.done; }, overdue: function (t) { return !t.done && t.due && t.due < td; }, mine: function (t) { return !t.done && t.assignee === mine; }, done: function (t) { return t.done; }, all: function () { return true; } };
    var list = S.tasks.filter(test[S.taskFilter]).filter(function (t) { if (!S.q) return true; var r = recById(t.recordId); return (t.title + " " + (r ? r.name : "")).toLowerCase().indexOf(S.q.toLowerCase()) > -1; })
      .sort(function (a, b) { return (a.done - b.done) || String(a.due || "9999").localeCompare(String(b.due || "9999")); });
    var recOpts = S.records.filter(function (r) { return stageIx(r) < 4; }).slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).slice(0, 300);
    return '<div class="toolbar"><div class="views" role="group" aria-label="Task filter">' + F.map(function (f) { return '<button type="button" data-act="task-filter" data-v="' + f[0] + '" aria-pressed="' + (S.taskFilter === f[0]) + '">' + f[1] + '<span class="n">' + S.tasks.filter(test[f[0]]).length + "</span></button>"; }).join("") + "</div></div>" +
      '<section class="panel"><div class="panel__head"><h2>New task</h2></div><form class="panel__body" data-form="task-new"><div class="filters fg-task">' +
      '<label class="field"><span>Task</span><input class="input" id="t-title" required maxlength="200" placeholder="e.g. Call back about pricing"></label>' +
      '<label class="field"><span>Due</span><input class="input" type="date" id="t-due" value="' + dayKey(now() + 86400000) + '"></label>' +
      '<label class="field"><span>Assign to</span><select class="select" id="t-assignee">' + teamOptions(mine, true, "No one") + "</select></label>" +
      '<label class="field"><span>Linked record</span><select class="select" id="t-rec"><option value="">None</option>' + recOpts.map(function (r) { return '<option value="' + r.id + '">' + esc(r.name) + " · " + esc(r.formLabel) + "</option>"; }).join("") + "</select></label>" +
      '<button class="btn" type="submit">' + ic("plus") + "Add</button></div></form></section>" +
      '<section class="panel">' + (list.length ? '<div class="panel__body tasklist" style="padding-top:4px;padding-bottom:4px">' + list.map(taskRow).join("") + "</div>" : '<div class="empty"><b>' + (S.taskFilter === "overdue" ? "Nothing overdue" : "No tasks") + "</b>Add follow-ups here or from any record.</div>") + "</section>";
  }

  /* ---------- Analytics ---------- */
  function vAnalytics() {
    var d = S.anDays, a = S.analytics[d];
    var tabs = '<div class="views" role="group" aria-label="Date range">' + [7, 30, 90].map(function (n) { return '<button type="button" data-act="an-days" data-v="' + n + '" aria-pressed="' + (d === n) + '">Last ' + n + " days</button>"; }).join("") + "</div>";
    if (!a) { loadAnalytics(d); return '<div class="toolbar">' + tabs + '</div><div class="loading" style="min-height:30vh"><div class="spinner" role="img" aria-label="Loading"></div></div>'; }
    var s = a.site, conv = s.sessions ? (100 * s.formSubmits / s.sessions) : 0;
    var noData = !s.views && !s.sessions;
    var k = '<div class="kpis"><div class="kpi kpi--accent"><span class="label">Visits</span><b>' + s.sessions.toLocaleString() + '</b><span class="delta">' + s.views.toLocaleString() + ' page views</span></div>' +
      '<div class="kpi"><span class="label">Phone taps</span><b>' + s.calls.toLocaleString() + '</b><span class="delta">' + s.emails + " email clicks</span></div>" +
      '<div class="kpi"><span class="label">Form submissions</span><b>' + s.formSubmits.toLocaleString() + '</b><span class="delta">' + s.formStarts + " forms started</span></div>" +
      '<div class="kpi"><span class="label">Visit → lead</span><b>' + conv.toFixed(1) + '%</b><span class="delta">' + s.outbound + " outbound clicks</span></div></div>";
    var series = (a.series || []).map(function (x) { return { v: x.views, label: shortDay(x.date), short: shortDay(x.date) }; });
    var L = a.leads || {};
    var leadK = '<div class="kpis"><div class="kpi"><span class="label">New leads</span><b>' + (L.total || 0) + '</b><span class="delta">From website forms</span></div><div class="kpi"><span class="label">Contacted</span><b>' + (L.total ? Math.round(100 * L.replied / L.total) : 0) + '%</b><span class="delta">' + (L.replied || 0) + " of " + (L.total || 0) + '</span></div><div class="kpi"><span class="label">Avg first reply</span><b>' + hours(L.avgFirstReplyHours) + '</b><span class="delta">From submission to first contact</span></div><div class="kpi"><span class="label">Won</span><b>' + (L.won || 0) + '</b><span class="delta">Joined, enrolled, signed or hired</span></div></div>';
    var pct = function (tot) { return function (v) { return v.toLocaleString() + (tot ? " · " + Math.round(100 * v / tot) + "%" : ""); }; };
    return '<div class="toolbar">' + tabs + '<span class="spacer"></span><span class="muted small">Cookieless: no personal data, no IP addresses' + (a.demo ? " · sample data" : "") + "</span></div>" +
      (noData ? '<div class="banner">No website visits recorded yet. Analytics start once the /api/collect connection is set up (setup guide, step 5).</div>' : "") + k +
      '<section class="panel"><div class="panel__head"><h2>Page views per day</h2></div><div class="panel__body">' + (series.length ? chartSlot(series, { line: true, label: "Page views per day" }) : "") + "</div></section>" +
      '<div class="cols"><section class="panel"><div class="panel__head"><h2>Top pages</h2></div><div class="panel__body">' + hbars(a.pages, pct(s.views)) + '</div></section><section class="panel"><div class="panel__head"><h2>Traffic sources</h2></div><div class="panel__body">' + hbars(a.sources, pct(s.sessions)) + "</div></section></div>" +
      '<div class="cols"><section class="panel"><div class="panel__head"><h2>Devices</h2></div><div class="panel__body">' + hbars(a.devices, pct(s.sessions)) + '</div></section><section class="panel"><div class="panel__head"><h2>Countries</h2></div><div class="panel__body">' + hbars(a.countries, pct(s.sessions)) + "</div></section></div>" +
      '<h2 style="font-size:24px;margin-top:8px">Leads</h2>' + leadK + '<section class="panel"><div class="panel__head"><h2>Where leads are now</h2></div><div class="panel__body">' + hbars(L.byStage) + "</div></section>";
  }
  var anLoading = {};
  function loadAnalytics(d, force) {
    if (anLoading[d] && !force) return; anLoading[d] = 1;
    call("analyticsSummary", { days: d }).then(function (r) { S.analytics[d] = r; }).catch(function (e) { toast("Couldn't load analytics: " + e.message, { error: true }); S.analytics[d] = { site: { views: 0, sessions: 0, calls: 0, emails: 0, outbound: 0, formStarts: 0, formSubmits: 0 }, series: [], pages: [], sources: [], devices: [], countries: [], leads: {} }; })
      .then(function () { anLoading[d] = 0; if (S.view === "analytics") renderContent(); });
  }

  /* ---------- Settings ---------- */
  var SUBS = [["notifications", "Notifications", 1], ["team", "Team", 1], ["templates", "Reply templates", 0], ["stages", "Pipeline stages", 1], ["spam", "Spam filter", 1], ["privacy", "Privacy requests", 1], ["security", "Security", 0], ["connection", "Connection", 0]];
  function vSettings() {
    var sub = SUBS.filter(function (x) { return x[0] === S.sub; })[0] || SUBS[0];
    var nav = '<nav class="subnav" aria-label="Settings">' + SUBS.map(function (x) { return '<a href="#settings/' + x[0] + '"' + (x[0] === sub[0] ? ' aria-current="page"' : "") + ">" + x[1] + (x[2] && !isOwner() ? ic("lock") : "") + "</a>"; }).join("") + "</nav>";
    var body;
    if (sub[2] && !isOwner()) body = '<section class="panel"><div class="locked">' + ic("lock") + "<b>Owners only</b><span>Ask an Owner if this needs changing. Managers can work every record, task and reply template.</span></div></section>";
    else body = ({ notifications: sNotifications, team: sTeam, templates: sTemplates, stages: sStages, spam: sSpam, privacy: sPrivacy, security: sSecurity, connection: sConnection })[sub[0]]();
    return '<div class="settings">' + nav + '<div class="stack">' + body + "</div></div>";
  }
  var settingsLoading = false;
  function needSettings() {
    if (S.settings) return false;
    if (settingsLoading) return true; settingsLoading = true;
    call("settingsGet").then(function (r) { settingsLoading = false; return r; }, function (e) { settingsLoading = false; throw e; }).then(function (r) { S.settings = r.settings; if (r.forms) S.forms = r.forms; if (S.view === "settings") renderContent(); }).catch(function (e) { toast(e.message, { error: true }); });
    return true;
  }
  var LOADING = '<section class="panel"><div class="loading" style="min-height:200px"><div class="spinner" role="img" aria-label="Loading"></div></div></section>';
  function emails(list) { return (list || []).join(", "); }
  function parseEmails(s) { return String(s || "").split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(function (x) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x); }); }

  function sNotifications() {
    if (needSettings()) return LOADING;
    var n = S.settings.notifications || { all: [], forms: {} }, dg = S.settings.digest || {};
    var hrs = ""; for (var h = 5; h <= 11; h++) hrs += '<option value="' + h + '"' + (Number(dg.hour) === h ? " selected" : "") + ">" + h + ":00 am</option>";
    return '<form class="panel" data-form="notifications"><div class="panel__head"><h2>New-lead emails</h2></div><div class="panel__body">' +
      (n.all && n.all.length ? "" : '<div class="banner" style="margin-bottom:8px">New-lead emails are off until you add at least one recipient.</div>') +
      '<div class="formrow"><div><b>Every form</b><span>Who gets an email for each new submission, unless a form below has its own list.</span></div><label class="field"><span class="sr-only">Default recipients</span><textarea class="textarea" id="n-all" rows="2" placeholder="name@example.com, another@example.com" style="min-height:64px">' + esc(emails(n.all)) + "</textarea><small>Separate addresses with commas.</small></label></div>" +
      Object.keys(S.forms).map(function (k) { return '<div class="formrow"><div><b>' + esc(S.forms[k].label) + '</b><span>Leave empty to use the list above.</span></div><input class="input" data-nform="' + k + '" value="' + esc(emails(n.forms && n.forms[k])) + '" placeholder="Uses the default list" aria-label="Recipients for ' + esc(S.forms[k].label) + '"></div>'; }).join("") +
      '</div><div class="panel__head" style="border-top:1px solid var(--line)"><h2>Daily digest</h2></div><div class="panel__body">' +
      '<div class="formrow"><div><b>Morning summary</b><span>New leads, records waiting for a reply and overdue tasks, sent to every active team member.</span></div><div class="stack" style="gap:10px"><label class="check"><input type="checkbox" id="d-on"' + (dg.enabled !== false ? " checked" : "") + '> Send the daily digest</label><label class="field" style="max-width:220px"><span>Send at (Eastern)</span><select class="select" id="d-hour">' + hrs + "</select></label></div></div>" +
      '<div class="formrow"><div><b>Leave off the digest</b><span>Team members who shouldn\'t get it.</span></div><textarea class="textarea" id="d-ex" style="min-height:64px" aria-label="Excluded from the digest">' + esc(emails(dg.exclude)) + "</textarea></div>" +
      '<div class="row"><span class="spacer"></span><button class="btn" type="submit">Save notifications</button></div></div></form>';
  }
  function sTeam() {
    return '<section class="panel"><div class="panel__head"><h2>Team</h2><span class="spacer"></span><span class="muted small">Owners can change settings and delete records. Managers can work every record.</span></div>' +
      '<div class="tablewrap" style="display:block"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th></tr></thead><tbody>' +
      S.team.map(function (m) {
        var self = S.me && m.email === S.me.email;
        return '<tr style="cursor:default"><td><span class="row" style="flex-wrap:nowrap"><span class="avatar avatar--sm">' + esc(initials(m.name, m.email)) + "</span>" + esc(m.name || "—") + (self ? ' <span class="dim small">(you)</span>' : "") + '</span></td><td class="ellip">' + esc(m.email) + "</td>" +
          '<td><select class="select select--sm" style="width:130px" data-change="team-role" data-email="' + esc(m.email) + '"' + (self ? " disabled" : "") + ' aria-label="Role for ' + esc(m.email) + '"><option' + (m.role === "Owner" ? " selected" : "") + ">Owner</option><option" + (m.role === "Manager" ? " selected" : "") + ">Manager</option></select></td>" +
          "<td>" + (self ? '<span class="pill pill--s3">Active</span>' : '<button class="btn btn--sm ' + (m.active ? "btn--ghost" : "") + '" data-act="team-toggle" data-email="' + esc(m.email) + '">' + (m.active ? "Remove access" : "Restore access") + "</button>") + "</td></tr>";
      }).join("") + "</tbody></table></div></section>" +
      '<form class="panel" data-form="team-add"><div class="panel__head"><h2>Add someone</h2></div><div class="panel__body"><div class="filters fg-team">' +
      '<label class="field"><span>Name</span><input class="input" id="m-name" maxlength="120" required></label><label class="field"><span>Email</span><input class="input" type="email" id="m-email" required></label>' +
      '<label class="field"><span>Role</span><select class="select" id="m-role"><option>Manager</option><option>Owner</option></select></label><button class="btn" type="submit">' + ic("plus") + 'Add</button></div><p class="small dim" style="margin:12px 0 0">They sign in at ' + esc(location.origin) + '/admin with this email. Removing access signs them out everywhere.</p></div></form>';
  }
  var tplEdit = null, tplLoading = false;
  function sTemplates() {
    if (!S.templates) { if (!tplLoading) { tplLoading = true; call("templatesList").then(function (r) { S.templates = r.templates; renderContent(); }).catch(function (e) { toast(e.message, { error: true }); }).then(function () { tplLoading = false; }); } return LOADING; }
    var t = tplEdit;
    return '<section class="panel"><div class="panel__head"><h2>Reply templates</h2><span class="spacer"></span><button class="btn btn--sm" data-act="tpl-new">' + ic("plus") + "New template</button></div>" +
      (S.templates.length ? '<div class="list">' + S.templates.map(function (x) { return '<button class="item" data-act="tpl-edit" data-id="' + x.id + '"' + (t && t.id === x.id ? ' style="background:var(--panel2)"' : "") + '><span class="t"><b>' + esc(x.name) + "</b><span>" + esc(x.subject) + "</span></span>" + ic("stage") + "</button>"; }).join("") + "</div>" : '<div class="empty"><b>No templates yet</b>Create one to reply in a couple of clicks.</div>') + "</section>" +
      (t ? '<form class="panel" data-form="tpl"><div class="panel__head"><h2>' + (t.id ? "Edit template" : "New template") + '</h2></div><div class="panel__body stack">' +
        '<label class="field"><span>Name</span><input class="input" id="tp-name" value="' + esc(t.name) + '" maxlength="120" required></label>' +
        '<label class="field"><span>Email subject</span><input class="input" id="tp-subject" value="' + esc(t.subject) + '" maxlength="200"></label>' +
        '<label class="field"><span>Message</span><textarea class="textarea" id="tp-body" style="min-height:220px">' + esc(t.body) + "</textarea><small>Fill-ins: {{firstName}} {{name}} {{interest}} {{location}} {{business}} {{phone}} {{myName}}</small></label>" +
        '<div class="row">' + (t.id ? '<button class="btn btn--danger btn--sm" type="button" data-act="tpl-delete">' + ic("trash") + "Delete</button>" : "") + '<span class="spacer"></span><button class="btn btn--ghost" type="button" data-act="tpl-cancel">Cancel</button><button class="btn" type="submit">Save template</button></div></div></form>' : "");
  }
  function sStages() {
    if (needSettings()) return LOADING;
    return '<form class="panel" data-form="stages"><div class="panel__head"><h2>Pipeline stages</h2><span class="spacer"></span><span class="muted small">Five stages per form. Stage 4 counts as won; stage 5 is closed.</span></div><div class="panel__body">' +
      Object.keys(S.forms).map(function (k) {
        return '<div class="formrow"><div><b>' + esc(S.forms[k].label) + '</b><span>' + esc(S.forms[k].page || "") + '</span></div><div class="stages5">' + S.forms[k].stages.map(function (s, i) { return '<input class="input input--sm" data-stage-form="' + k + '" data-i="' + i + '" value="' + esc(s) + '" maxlength="30" required aria-label="' + esc(S.forms[k].label) + " stage " + (i + 1) + '">'; }).join("") + "</div></div>";
      }).join("") + '<div class="row" style="margin-top:14px"><span class="small dim">Renaming a stage moves its records to the new name.</span><span class="spacer"></span><button class="btn" type="submit">Save stages</button></div></div></form>';
  }
  var qLoading = false;
  function sSpam() {
    if (needSettings()) return LOADING;
    var sp = S.settings.spam || {};
    if (!S.quarantine && !qLoading) { qLoading = true; call("quarantineList").then(function (r) { S.quarantine = r.items; if (S.view === "settings" && S.sub === "spam") renderContent(); }).catch(function () {}).then(function () { qLoading = false; }); }
    return '<form class="panel" data-form="spam"><div class="panel__head"><h2>Spam filter</h2></div><div class="panel__body">' +
      '<div class="formrow"><div><b>Blocked words</b><span>Submissions containing any of these go to quarantine instead of the CRM.</span></div><textarea class="textarea" id="sp-words">' + esc((sp.words || []).join(", ")) + "</textarea></div>" +
      '<div class="formrow"><div><b>Most links allowed</b><span>More links than this sends it to quarantine.</span></div><input class="input" type="number" min="0" max="20" id="sp-links" value="' + esc(sp.maxLinks != null ? sp.maxLinks : 2) + '" style="max-width:120px"></div>' +
      '<p class="small dim" style="margin:12px 0">Bots that fill the hidden “website” field are dropped silently and never stored.</p><div class="row"><span class="spacer"></span><button class="btn" type="submit">Save filter</button></div></div></form>' +
      '<section class="panel"><div class="panel__head"><h2>Quarantine</h2><span class="spacer"></span>' + (S.quarantine && S.quarantine.length ? '<span class="badge">' + S.quarantine.length + "</span>" : "") + "</div>" +
      (!S.quarantine ? '<div class="loading" style="min-height:120px"><div class="spinner"></div></div>' : S.quarantine.length ? '<div class="list">' + S.quarantine.map(function (q) {
        var p = {}; try { p = JSON.parse(q.payload || "{}"); } catch (e) {}
        var nm = ((p.first_name || p.parent_first_name || "") + " " + (p.last_name || p.parent_last_name || "")).trim() || "Unknown";
        return '<div class="item" style="flex-wrap:wrap"><span class="t"><b>' + esc(nm) + " · " + esc(formLabel(q.form)) + "</b><span>" + esc(q.reason) + " · " + esc(ago(q.createdAt)) + "</span><span>" + esc(String(p.message || p.email || "").slice(0, 140)) + '</span></span><button class="btn btn--ghost btn--sm" data-act="q-approve" data-id="' + q.id + '">' + ic("check") + 'Not spam</button><button class="btn btn--quiet btn--sm" data-act="q-remove" data-id="' + q.id + '">Delete</button></div>';
      }).join("") + "</div>" : '<div class="empty">Nothing in quarantine.</div>') + "</section>";
  }
  function sPrivacy() {
    return '<section class="panel"><div class="panel__head"><h2>Privacy requests</h2></div><div class="panel__body stack">' +
      '<p class="muted" style="margin:0">When someone asks what you hold about them, or asks you to delete it, look them up by the email they used on the website.</p>' +
      '<form class="row" data-form="privacy-export" style="align-items:end"><label class="field" style="flex:1;min-width:220px"><span>Email</span><input class="input" type="email" id="pv-email" required></label><button class="btn btn--ghost" type="submit">' + ic("download") + "Export their data</button></form>" +
      '<div class="banner banner--red"><span><b>Erase</b> permanently deletes every record, note and task for an email address. This can\'t be undone.</span></div>' +
      '<form class="row" data-form="privacy-erase" style="align-items:end"><label class="field" style="flex:1;min-width:220px"><span>Email to erase</span><input class="input" type="email" id="pe-email" required></label><button class="btn btn--danger" type="submit">' + ic("trash") + "Erase…</button></form></div></section>";
  }
  function sSecurity() {
    var s = readSession();
    return '<section class="panel"><div class="panel__head"><h2>Your session</h2></div><div class="panel__body"><dl class="dl"><dt>Signed in as</dt><dd>' + esc(S.me ? (S.me.name ? S.me.name + " · " : "") + S.me.email : "") + "</dd><dt>Role</dt><dd>" + esc(S.me ? S.me.role : "") + "</dd><dt>Session ends</dt><dd>" + esc(s ? fullDate(new Date(s.expires).toISOString()) : "—") + '</dd></dl><div class="row" style="margin-top:14px"><button class="btn btn--ghost" data-act="signout">' + ic("out") + "Sign out</button></div></div></section>" +
      (isOwner() ? '<section class="panel"><div class="panel__head"><h2>Sign out everyone</h2></div><div class="panel__body stack"><p class="muted" style="margin:0">Ends every session on every device, including yours. Use it if a phone or laptop is lost, or someone leaves the team.</p><div class="row"><button class="btn btn--danger" data-act="signout-all">Sign out everyone</button></div></div></section>' : "") +
      (DEMO ? '<section class="panel"><div class="panel__head"><h2>Demo</h2><span class="tag-demo">Demo</span></div><div class="panel__body stack"><p class="muted" style="margin:0">See what the CRM looks like for each role, or put the sample data back the way it started.</p><div class="row"><button class="btn btn--ghost" data-act="demo-role" data-role="' + (isOwner() ? "Manager" : "Owner") + '">View as ' + (isOwner() ? "a Manager" : "an Owner") + '</button><button class="btn btn--quiet" data-act="demo-reset">Reset sample data</button></div></div></section>' : "");
  }
  function sConnection() {
    return '<section class="panel"><div class="panel__head"><h2>Connection</h2></div><div class="panel__body"><dl class="dl"><dt>Mode</dt><dd>' + (DEMO ? '<span class="tag-demo">Demo</span> Sample data in this browser. Website forms still go to the thank-you page but aren\'t stored anywhere.' : '<span class="pill pill--s3">Connected</span> Google Sheet') + "</dd>" +
      (DEMO ? "" : '<dt>Apps Script URL</dt><dd><span class="code">' + esc(C.endpoint.replace(/(\/macros\/s\/.{6}).+(.{4}\/exec)$/, "$1…$2")) + "</span></dd>") +
      '<dt>Website analytics</dt><dd id="collect-status">Checking…</dd></dl><div class="row" style="margin-top:14px">' + (DEMO ? "" : '<button class="btn btn--ghost" data-act="health">Test the connection</button>') + '</div>' +
      (DEMO ? '<p class="small dim" style="margin:14px 0 0">To connect, follow SETUP-GUIDE.md from the CRM setup package and paste the Apps Script URL into config.js (SITE_CONFIG.endpoint).</p>' : "") + "</div></section>";
  }
  after.settings = function () {
    var cs = $("#collect-status");
    if (cs) fetch("/api/collect?check=1", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { cs.innerHTML = j.configured ? '<span class="pill pill--s3">Connected</span>' : "Not set up yet: add GAS_URL and COLLECT_SECRET in Cloudflare (setup guide, step 5)."; }).catch(function () { cs.textContent = "Not available here (works on the live Cloudflare site)."; });
  };

  /* ---------- CSV ---------- */
  function exportCsv() {
    var list = S.view === "records" ? filtered() : S.records.filter(function (r) { return matchQ(r, S.q); });
    if (!list.length) { toast("Nothing to export."); return; }
    var base = ["createdAt", "name", "first_name", "last_name", "email", "phone", "formLabel", "interest", "status", "assignee", "tags", "source", "page", "landing", "utm_source", "utm_medium", "utm_campaign", "message"];
    var extra = {}; list.forEach(function (r) { Object.keys(r).forEach(function (k) { if (base.indexOf(k) < 0 && SKIP.indexOf(k) < 0) extra[k] = 1; }); });
    if (list.some(function (r) { return r.resume_url; })) extra.resume_url = 1;
    var cols = base.concat(Object.keys(extra));
    var cell = function (v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var csv = "\ufeff" + cols.map(function (c) { return cell(c === "formLabel" ? "form" : c === "status" ? "stage" : c); }).join(",") + "\r\n" + list.map(function (r) { return cols.map(function (c) { return cell(c === "assignee" ? memberName(r[c]) : r[c]); }).join(","); }).join("\r\n");
    download("arch-training-records-" + today() + ".csv", csv, "text/csv;charset=utf-8");
    toast("Exported " + list.length + " record" + (list.length === 1 ? "" : "s"));
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- actions ---------- */
  var ACT = {
    "nav-open": function () { $("#shell").classList.add("nav-open"); var a = $(".side__nav a"); if (a) a.focus(); },
    "nav-close": function () { $("#shell").classList.remove("nav-open"); },
    "search-toggle": function () { var t = $("#top"); t.classList.toggle("search-open"); if (t.classList.contains("search-open")) $("#q").focus(); },
    refresh: function () { S.analytics = {}; S.quarantine = null; load(); if (S.view === "settings") { S.settings = null; S.templates = null; } toast("Up to date"); },
    "export": exportCsv,
    signout: function () { call("logout").catch(function () {}); clearSession(); S.token = null; S.me = null; closeDrawer(true); S.auth = { state: "form", msg: "You've signed out." }; history.replaceState(null, "", location.pathname); renderAuth(); },
    demo: function (el) { rawCall("demoSignIn", { role: el.getAttribute("data-role") || "Owner" }).then(function (res) { S.token = res.token; S.me = res.me; saveSession(res.token, res.expires); if (!location.hash || location.hash === "#") location.hash = "#dashboard"; startApp(); }); },
    "auth-back": function () { S.auth = { state: "form", email: S.auth.email, keep: S.auth.keep }; renderAuth(); },
    "set-view": function (el, e) { S.f.view = el.getAttribute("data-v"); S.page = 0; S.sel = {}; if (S.view !== "records") { e.preventDefault(); location.hash = "#records"; } else { e.preventDefault(); renderContent(); } },
    "clear-filters": function () { S.f = { view: S.f.view, form: "", stage: "", assignee: "", range: "all", tag: "" }; S.q = ""; $("#q").value = ""; S.page = 0; renderContent(); },
    sort: function (el) { var k = el.getAttribute("data-k"); S.sort = { k: k, d: S.sort.k === k ? -S.sort.d : (k === "createdAt" ? -1 : 1) }; renderContent(); },
    page: function (el) { S.page += +el.getAttribute("data-d"); renderContent(); window.scrollTo(0, 0); },
    sel: function (el, e) { e.stopPropagation(); S.sel[el.getAttribute("data-id")] = el.checked; renderContent(); },
    "sel-all": function (el) { var list = filtered().slice(S.page * PER_PAGE, (S.page + 1) * PER_PAGE); list.forEach(function (r) { S.sel[r.id] = el.checked; }); renderContent(); },
    "sel-none": function () { S.sel = {}; renderContent(); },
    "bulk-tag": function () {
      var ids = selIds(); var t = window.prompt("Tag to add to " + ids.length + " record" + (ids.length === 1 ? "" : "s") + ":"); t = (t || "").trim().slice(0, 40); if (!t) return;
      ids.forEach(function (id) { var r = recById(id); var tg = tagsOf(r); if (tg.indexOf(t) < 0) { tg.push(t); r.tags = tg.join(", "); } });
      renderContent(); bulk("tag", t, ids, "Tagged “" + t + "”");
    },
    "bulk-delete": function () {
      var ids = selIds();
      dialog({ title: "Delete " + ids.length + " record" + (ids.length === 1 ? "" : "s") + "?", body: "Their notes, history and tasks are deleted too. This can't be undone.", ok: "Delete", danger: true }).then(function (ok) {
        if (!ok) return; var keep = S.records.slice();
        S.records = S.records.filter(function (r) { return ids.indexOf(r.id) < 0; }); S.sel = {}; refreshViews();
        call("bulk", { op: "delete", ids: ids }).then(function () { toast("Deleted " + ids.length); }).catch(function (e) { S.records = keep; refreshViews(); toast("Couldn't delete: " + e.message, { error: true }); });
      });
    },
    pipe: function (el) { S.pipe = el.getAttribute("data-v"); renderContent(); },
    "task-filter": function (el) { S.taskFilter = el.getAttribute("data-v"); renderContent(); },
    "task-done": function (el) {
      var t = S.tasks.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]; if (!t) return;
      var before = t.done; t.done = el.checked; refreshViews();
      call("taskSave", { task: t }).then(function () { if (t.done && t.recordId) localActivity(t.recordId, "task", "Task completed: " + t.title); if (S.recordId) renderDrawer(); if (t.done) toast("Task done", { action: "Undo", onAction: function () { el.checked = false; t.done = false; call("taskSave", { task: t }); refreshViews(); } }); })
        .catch(function (e) { t.done = before; refreshViews(); toast("Couldn't save: " + e.message, { error: true }); });
    },
    "task-remove": function (el) {
      var id = el.getAttribute("data-id"), keep = S.tasks.slice();
      S.tasks = S.tasks.filter(function (x) { return x.id !== id; }); refreshViews();
      call("taskRemove", { id: id }).catch(function (e) { S.tasks = keep; refreshViews(); toast("Couldn't delete: " + e.message, { error: true }); });
    },
    "an-days": function (el) { S.anDays = +el.getAttribute("data-v"); renderContent(); },
    "drawer-close": function () { closeDrawer(); },
    stage: function (el) { var r = recById(S.recordId); var v = el.getAttribute("data-v"); if (r && r.status !== v) patchRecord(r.id, { status: v }); },
    "tag-remove": function (el) { var r = recById(S.recordId); var t = el.getAttribute("data-v"); patchRecord(r.id, { tags: tagsOf(r).filter(function (x) { return x !== t; }).join(", ") }); },
    copy: function (el) { var v = el.getAttribute("data-v"); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast("Copied"); }).catch(function () { window.prompt("Copy this:", v); }); },
    "send-tpl": function () { var r = recById(S.recordId), t = (S.templates || []).filter(function (x) { return x.id === drawerState.tpl; })[0]; if (!r || !t) return; setTimeout(function () { patchRecord(r.id, { emailed: { template: t.name, subject: fillTpl(t.subject, r) } }); }, 300); return true; },
    merge: function () {
      var r = recById(S.recordId), o = r && recById(r.duplicateOf); if (!o) return;
      dialog({ title: "Merge into " + o.name + "?", body: "This submission's details, tags, notes and tasks move onto the original record, and this copy is removed.", ok: "Merge" }).then(function (ok) {
        if (!ok) return;
        call("merge", { id: r.id, into: o.id }).then(function (res) { S.records = S.records.filter(function (x) { return x.id !== r.id; }); S.activity.forEach(function (a) { if (a.recordId === r.id) a.recordId = o.id; }); S.tasks.forEach(function (t) { if (t.recordId === r.id) t.recordId = o.id; }); if (res.record) Object.assign(o, res.record); localActivity(o.id, "merge", "Merged a later " + r.formLabel + " submission"); location.hash = "#r=" + o.id; refreshViews(); toast("Merged"); })
          .catch(function (e) { toast("Couldn't merge: " + e.message, { error: true }); });
      });
    },
    "not-dup": function () { patchRecord(S.recordId, { duplicateOf: "" }, { ok: "Marked as not a duplicate" }); },
    "delete-record": function () {
      var r = recById(S.recordId);
      dialog({ title: "Delete " + r.name + "?", body: "Their notes, history and tasks are deleted too. This can't be undone.", ok: "Delete", danger: true }).then(function (ok) {
        if (!ok) return; var keep = S.records.slice();
        S.records = S.records.filter(function (x) { return x.id !== r.id; }); closeDrawer(); refreshViews();
        call("remove", { id: r.id }).then(function () { toast("Deleted"); }).catch(function (e) { S.records = keep; refreshViews(); toast("Couldn't delete: " + e.message, { error: true }); });
      });
    },
    "team-toggle": function (el) {
      var m = clone(S.team.filter(function (x) { return x.email === el.getAttribute("data-email"); })[0]); m.active = !m.active;
      var go = function () { call("teamSave", { member: m }).then(function (r) { S.team = r.team; renderContent(); toast(m.active ? "Access restored" : "Access removed"); }).catch(function (e) { toast(e.message, { error: true }); }); };
      if (!m.active) dialog({ title: "Remove " + (m.name || m.email) + "?", body: "They're signed out everywhere and can't sign in again until you restore access. Their records stay assigned to them.", ok: "Remove access", danger: true }).then(function (ok) { if (ok) go(); }); else go();
    },
    "tpl-new": function () { tplEdit = { id: "", name: "", subject: "", body: "Hi {{firstName}},\n\n\n\n{{myName}}\n{{business}}\n{{phone}}" }; renderContent(); setTimeout(function () { var i = $("#tp-name"); if (i) i.focus(); }, 0); },
    "tpl-edit": function (el) { tplEdit = clone(S.templates.filter(function (x) { return x.id === el.getAttribute("data-id"); })[0]); renderContent(); },
    "tpl-cancel": function () { tplEdit = null; renderContent(); },
    "tpl-delete": function () {
      dialog({ title: "Delete “" + tplEdit.name + "”?", ok: "Delete", danger: true }).then(function (ok) {
        if (!ok) return; var id = tplEdit.id;
        call("templateRemove", { id: id }).then(function () { S.templates = S.templates.filter(function (x) { return x.id !== id; }); tplEdit = null; renderContent(); toast("Template deleted"); }).catch(function (e) { toast(e.message, { error: true }); });
      });
    },
    "q-approve": function (el) { var id = el.getAttribute("data-id"); el.classList.add("is-busy"); call("quarantineApprove", { id: id }).then(function (r) { S.quarantine = S.quarantine.filter(function (x) { return x.id !== id; }); if (r.record) { S.records.unshift(r.record); } renderSide(); renderContent(); toast("Moved to Records"); }).catch(function (e) { el.classList.remove("is-busy"); toast(e.message, { error: true }); }); },
    "q-remove": function (el) { var id = el.getAttribute("data-id"); call("quarantineRemove", { id: id }).then(function () { S.quarantine = S.quarantine.filter(function (x) { return x.id !== id; }); renderContent(); }).catch(function (e) { toast(e.message, { error: true }); }); },
    "signout-all": function () { dialog({ title: "Sign out everyone?", body: "Every team member, you included, will need a new sign-in link.", ok: "Sign out everyone", danger: true }).then(function (ok) { if (ok) call("signOutEveryone").then(function () { expire("Everyone has been signed out."); }).catch(function (e) { toast(e.message, { error: true }); }); }); },
    "demo-role": function (el) { rawCall("demoSignIn", { role: el.getAttribute("data-role") }).then(function (res) { S.token = res.token; S.me = res.me; saveSession(res.token, res.expires); S.settings = null; renderSide(); renderContent(); load(); toast("Now viewing as " + res.me.name + " (" + res.me.role + ")"); }); },
    "demo-reset": function () { dialog({ title: "Reset the sample data?", body: "Every change you've made in the demo is undone.", ok: "Reset" }).then(function (ok) { if (!ok) return; window.ArchCrmDemo.reset(); S.settings = null; S.templates = null; S.quarantine = null; S.analytics = {}; load(); toast("Sample data reset"); }); },
    health: function (el) {
      el.classList.add("is-busy");
      fetch(C.endpoint + (C.endpoint.indexOf("?") > -1 ? "&" : "?") + "action=health").then(function (r) { return r.json(); }).then(function (j) { toast(j.ok ? "Connected: the Google Sheet is answering" : "Unexpected answer", { error: !j.ok }); }).catch(function () { toast("No answer from Apps Script. Check the URL in config.js and that the deployment allows Anyone.", { error: true }); }).then(function () { el.classList.remove("is-busy"); });
    }
  };
  function selIds() { return Object.keys(S.sel).filter(function (k) { return S.sel[k] && recById(k); }); }
  function bulk(op, value, ids, ok) {
    return call("bulk", { op: op, value: value, ids: ids }).then(function () { toast(ok); load(); }).catch(function (e) { toast("Couldn't update: " + e.message, { error: true }); load(); });
  }

  var CHANGE = {
    filter: function (el) { S.f[el.getAttribute("data-k")] = el.value; S.page = 0; renderContent(); },
    assign: function (el) { patchRecord(S.recordId, { assignee: el.value }, { ok: el.value ? "Assigned to " + memberName(el.value) : "Unassigned" }); },
    tpl: function (el) {
      drawerState.tpl = el.value;
      if (!S.templates) call("templatesList").then(function (r) { S.templates = r.templates; renderDrawer(); });
      renderDrawer();
    },
    "card-stage": function (el) { var r = recById(el.getAttribute("data-id")); if (r && r.status !== el.value) patchRecord(r.id, { status: el.value }, { ok: r.name + " moved to " + el.value }); },
    "bulk-stage": function (el) {
      var i = +el.value; if (el.value === "") return; var ids = selIds(), groups = {};
      ids.forEach(function (id) { var r = recById(id), name = stagesOf(r)[i]; (groups[name] = groups[name] || []).push(id); r.status = name; r.statusAt = new Date().toISOString(); });
      S.sel = {}; refreshViews();
      Promise.all(Object.keys(groups).map(function (name) { return call("bulk", { op: "status", value: name, ids: groups[name] }); })).then(function () { toast("Moved " + ids.length + " to " + GENERIC[i]); load(); }).catch(function (e) { toast("Couldn't update: " + e.message, { error: true }); load(); });
    },
    "bulk-assign": function (el) {
      if (!el.value) return; var v = el.value === "_none" ? "" : el.value, ids = selIds();
      ids.forEach(function (id) { recById(id).assignee = v; }); S.sel = {}; refreshViews();
      bulk("assign", v, ids, v ? "Assigned to " + memberName(v) : "Unassigned");
    },
    "team-role": function (el) {
      var m = clone(S.team.filter(function (x) { return x.email === el.getAttribute("data-email"); })[0]); m.role = el.value;
      call("teamSave", { member: m }).then(function (r) { S.team = r.team; toast((m.name || m.email) + " is now " + (m.role === "Owner" ? "an Owner" : "a Manager")); }).catch(function (e) { toast(e.message, { error: true }); renderContent(); });
    }
  };

  var FORM = {
    "tag-add": function (f) { var i = $("#d-tag"), t = i.value.trim().replace(/,/g, " ").slice(0, 40); if (!t) return; var r = recById(S.recordId), tg = tagsOf(r); if (tg.indexOf(t) < 0) { tg.push(t); patchRecord(r.id, { tags: tg.join(", ") }); } i.value = ""; setTimeout(function () { var x = $("#d-tag"); if (x) x.focus(); }, 0); },
    note: function () { var i = $("#d-note"), v = i.value.trim(); if (!v) { i.focus(); return; } i.value = ""; patchRecord(S.recordId, { note: v }, { ok: "Note added" }); },
    "task-add": function () { var t = $("#d-task").value.trim(); if (!t) return; saveTask({ title: t, due: $("#d-due").value, assignee: S.me.email, recordId: S.recordId }); },
    "task-new": function () { var t = $("#t-title").value.trim(); if (!t) { $("#t-title").focus(); return; } saveTask({ title: t, due: $("#t-due").value, assignee: $("#t-assignee").value, recordId: $("#t-rec").value }, function () { var i = $("#t-title"); if (i) { i.value = ""; i.focus(); } }); },
    notifications: function (f) {
      var forms = {}; $$("[data-nform]", f).forEach(function (i) { var l = parseEmails(i.value); if (l.length) forms[i.getAttribute("data-nform")] = l; });
      var s = { notifications: { all: parseEmails($("#n-all").value), forms: forms }, digest: { enabled: $("#d-on").checked, hour: +$("#d-hour").value, exclude: parseEmails($("#d-ex").value) } };
      saveSettings(s, "Notifications saved", f);
    },
    stages: function (f) {
      var st = {}, renames = [];
      Object.keys(S.forms).forEach(function (k) {
        var vals = $$('[data-stage-form="' + k + '"]', f).map(function (i) { return i.value.trim().slice(0, 30); });
        if (vals.some(function (v) { return !v; }) || new Set(vals).size !== 5) return;
        var old = S.forms[k].stages; st[k] = vals;
        old.forEach(function (o, i) { if (o !== vals[i]) renames.push({ form: k, from: o, to: vals[i] }); });
      });
      saveSettings({ stages: st }, "Stages saved", f).then(function (ok) {
        if (!ok || !renames.length) return;
        var jobs = {}; renames.forEach(function (rn) { S.records.forEach(function (r) { if (r.form === rn.form && r.status === rn.from) { (jobs[rn.to] = jobs[rn.to] || []).push(r.id); } }); });
        Promise.all(Object.keys(jobs).map(function (to) { return call("bulk", { op: "status", value: to, ids: jobs[to] }); })).then(function () { load(); });
      });
    },
    spam: function (f) { saveSettings({ spam: { words: $("#sp-words").value.split(/[,\n]+/).map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean), maxLinks: Math.max(0, Math.min(20, +$("#sp-links").value || 0)) } }, "Spam filter saved", f); },
    "team-add": function (f) {
      var m = { name: $("#m-name").value.trim(), email: $("#m-email").value.trim().toLowerCase(), role: $("#m-role").value, active: true };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) { toast("Enter a valid email.", { error: true }); return; }
      busy(f, call("teamSave", { member: m }).then(function (r) { S.team = r.team; renderContent(); toast(m.name + " added as " + (m.role === "Owner" ? "an Owner" : "a Manager")); }));
    },
    tpl: function (f) {
      var t = { id: tplEdit.id, name: $("#tp-name").value.trim(), subject: $("#tp-subject").value.trim(), body: $("#tp-body").value };
      busy(f, call("templateSave", { template: t }).then(function (r) { var ix = S.templates.map(function (x) { return x.id; }).indexOf(r.template.id); if (ix > -1) S.templates[ix] = r.template; else S.templates.push(r.template); tplEdit = null; renderContent(); toast("Template saved"); }));
    },
    "privacy-export": function (f) {
      var em = $("#pv-email").value.trim();
      busy(f, call("privacyExport", { email: em }).then(function (r) { if (!r.export.records.length) { toast("No records for " + em); return; } download("privacy-export-" + em.replace(/[^\w.-]/g, "_") + ".json", JSON.stringify(r.export, null, 2), "application/json"); toast("Exported " + r.export.records.length + " record" + (r.export.records.length === 1 ? "" : "s")); }));
    },
    "privacy-erase": function (f) {
      var em = $("#pe-email").value.trim().toLowerCase(); if (!em) return;
      var n = S.records.filter(function (r) { return r.email === em; }).length;
      dialog({ title: "Erase " + em + "?", body: n + " record" + (n === 1 ? "" : "s") + " and all their notes, history and tasks will be permanently deleted.", typed: "ERASE", ok: "Erase permanently", danger: true }).then(function (ok) {
        if (!ok) return;
        busy(f, call("privacyErase", { email: em, confirm: "ERASE" }).then(function (r) { S.records = S.records.filter(function (x) { return x.email !== em; }); $("#pe-email").value = ""; refreshViews(); toast("Erased " + r.erased + " record" + (r.erased === 1 ? "" : "s")); }));
      });
    }
  };
  function busy(f, p) { var b = f && f.querySelector('[type="submit"]'); if (b) b.classList.add("is-busy"); return p.catch(function (e) { toast(e.message, { error: true }); }).then(function (v) { if (b) b.classList.remove("is-busy"); return v; }); }
  function saveSettings(patch, ok, f) {
    return busy(f, call("settingsSave", { settings: patch }).then(function (r) { S.settings = r.settings; if (r.forms) S.forms = r.forms; renderContent(); toast(ok); return true; }));
  }
  function saveTask(t, done) {
    var tmp = Object.assign({ id: "tmp" + Date.now(), done: false, createdAt: new Date().toISOString() }, t); S.tasks.push(tmp); refreshViews();
    var send = Object.assign({}, tmp); delete send.id;
    call("taskSave", { task: send }).then(function (r) { Object.assign(tmp, r.task); if (t.recordId) localActivity(t.recordId, "task", "Task added: " + t.title + (t.due ? " (due " + t.due + ")" : "")); refreshViews(); toast("Task added"); done && done(); })
      .catch(function (e) { S.tasks = S.tasks.filter(function (x) { return x !== tmp; }); refreshViews(); toast("Couldn't add: " + e.message, { error: true }); });
  }

  /* ---------- event wiring ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    if (el && ACT[el.getAttribute("data-act")]) {
      var tag = el.tagName;
      if (tag === "INPUT") { ACT[el.getAttribute("data-act")](el, e); return; }
      var keep = ACT[el.getAttribute("data-act")](el, e);
      if (tag === "A" && !keep && el.getAttribute("data-act") !== "set-view") e.preventDefault();
      return;
    }
    var row = e.target.closest("tr[data-id], .rcard[data-id], .kcard[data-id]");
    if (row && !e.target.closest("select, input, a, button, label")) { location.hash = "#r=" + row.getAttribute("data-id"); return; }
    var nav = e.target.closest(".side__nav a"); if (nav) $("#shell").classList.remove("nav-open");
  });
  document.addEventListener("change", function (e) { var el = e.target.closest("[data-change]"); if (el && CHANGE[el.getAttribute("data-change")]) CHANGE[el.getAttribute("data-change")](el, e); });
  document.addEventListener("submit", function (e) { var f = e.target.closest("[data-form]"); if (f && FORM[f.getAttribute("data-form")]) { e.preventDefault(); FORM[f.getAttribute("data-form")](f); } });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if ($(".dialog-scrim")) return; if (S.recordId) { closeDrawer(); return; } var sh = $("#shell"); if (sh && sh.classList.contains("nav-open")) sh.classList.remove("nav-open"); }
    if (e.key === "Enter" && e.target.matches && e.target.matches("tr[data-id], .kcard[data-id], .rcard[data-id]")) location.hash = "#r=" + e.target.getAttribute("data-id");
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "") && $("#q")) { e.preventDefault(); $("#q").focus(); }
    if (e.key === "Tab" && S.recordId) { var d = $("#drawer"); var f = $$("a[href], button:not([disabled]), input, select, textarea", d).filter(function (x) { return x.offsetParent !== null; }); if (!f.length) return; var i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); } }
  });
  // Quiet background refresh every 2 minutes while the tab is visible and nobody is typing.
  setInterval(function () {
    if (!S.token || document.visibilityState !== "visible" || now() - S.loadedAt < 110000) return;
    var a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== "q") return;
    if ($(".dialog-scrim") || $(".bulk")) return;
    load();
  }, 30000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && S.token && now() - S.loadedAt > 300000) load(); });

  boot();
})();
