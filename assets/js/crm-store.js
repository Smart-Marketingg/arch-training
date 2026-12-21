/* ARCH Training — CRM client, shared by the public forms and /admin.
 * Reads window.SITE_CONFIG (config.js). With no endpoint set, everything runs in DEMO MODE:
 * form submissions are kept in this browser and /admin shows sample data. */
(function () {
  "use strict";
  var cfg = window.SITE_CONFIG || {};
  var endpoint = (cfg.endpoint || "").trim();

  /* Storage that never throws: localStorage / sessionStorage, else memory. */
  function safeStore(kind) {
    var mem = {}, s = null;
    try { s = window[kind]; var k = "__arch_t"; s.setItem(k, "1"); s.removeItem(k); } catch (e) { s = null; }
    return {
      get: function (k) { try { return s ? s.getItem(k) : (k in mem ? mem[k] : null); } catch (e) { return k in mem ? mem[k] : null; } },
      set: function (k, v) { try { if (s) s.setItem(k, v); else mem[k] = String(v); } catch (e) { mem[k] = String(v); } },
      del: function (k) { try { if (s) s.removeItem(k); } catch (e) {} delete mem[k]; },
      getJSON: function (k, d) { try { var v = this.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      setJSON: function (k, v) { this.set(k, JSON.stringify(v)); }
    };
  }
  var local = safeStore("localStorage"), session = safeStore("sessionStorage");

  /* Where the visitor came from (first page of the visit). No cookies, no IDs. */
  function attribution() {
    var a = session.getJSON("arch_attr", null);
    if (!a) {
      var q = new URLSearchParams(location.search);
      var ref = document.referrer && document.referrer.indexOf(location.origin) !== 0 ? document.referrer.split("?")[0] : "";
      a = { landing: location.pathname, referrer: ref, utm_source: q.get("utm_source") || "", utm_medium: q.get("utm_medium") || "", utm_campaign: q.get("utm_campaign") || "" };
      session.setJSON("arch_attr", a);
    }
    return a;
  }
  attribution();

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve({ name: file.name, type: file.type, size: file.size, data: String(r.result).split(",")[1] || "" }); };
      r.onerror = function () { reject(new Error("Couldn't read the file")); };
      r.readAsDataURL(file);
    });
  }

  /* Turn a <form> into a flat payload: repeated fields (checkboxes) are joined with ", ". */
  function payloadFrom(form) {
    var data = {}, fileInput = null;
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled) return;
      if (el.type === "file") { if (el.files && el.files[0]) fileInput = el.files[0]; return; }
      if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
      if (el.type === "submit" || el.type === "button") return;
      var v = String(el.value || "").trim();
      if (!v) return;
      data[el.name] = data[el.name] ? data[el.name] + ", " + v : v;
    });
    var a = attribution();
    data.form = form.getAttribute("data-form") || data.form_name || "";
    data.formLabel = form.getAttribute("data-form-label") || data.form_label || data.form;
    data.page = location.pathname;
    data.origin = location.origin;
    data.landing = a.landing; data.referrer = a.referrer;
    data.utm_source = a.utm_source; data.utm_medium = a.utm_medium; data.utm_campaign = a.utm_campaign;
    data.submittedAt = new Date().toISOString();
    return { data: data, file: fileInput };
  }

  function post(body) {
    // text/plain keeps this a "simple" request, so Apps Script accepts it without a CORS preflight.
    return fetch(endpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), keepalive: !body.file });
  }

  /* Public form submit. Resolves when the request has gone out (or in demo mode, immediately).
     Rejects only on a network failure. Never blocks longer than the caller's timeout. */
  function submit(form) {
    var p = payloadFrom(form);
    var go = p.file ? readFile(p.file).then(function (f) { p.data.file = f; return p.data; }) : Promise.resolve(p.data);
    return go.then(function (data) {
      if (!endpoint) {
        var inbox = local.getJSON("arch_demo_inbox", []);
        var copy = Object.assign({}, data); if (copy.file) copy.file = { name: copy.file.name, type: copy.file.type, size: copy.file.size };
        inbox.push(copy); local.setJSON("arch_demo_inbox", inbox.slice(-50));
        return { ok: true, demo: true };
      }
      return post(data).then(function () { return { ok: true }; });
    });
  }

  /* Admin API: readable JSON responses (simple POST, no custom headers). */
  function api(action, data) {
    if (!endpoint) return Promise.reject(new Error("demo"));
    var body = Object.assign({ action: action, origin: location.origin }, data || {});
    return fetch(endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }

  window.CrmStore = {
    demo: !endpoint, endpoint: endpoint, local: local, session: session,
    submit: submit, api: api, payloadFrom: payloadFrom, attribution: attribution
  };
})();
