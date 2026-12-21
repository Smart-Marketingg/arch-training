/* ARCH Training — Client Manager demo backend.
 * Used only when SITE_CONFIG.endpoint is empty. Mirrors the Apps Script API with fictional
 * sample data (example.com addresses) kept in this browser, with an in-memory fallback. */
(function () {
  "use strict";
  var STAGES = {
    membership: ["New inquiry", "Contacted", "Tour booked", "Joined", "Closed"],
    training: ["New inquiry", "Contacted", "Assessment booked", "Training", "Closed"],
    youth: ["New inquiry", "Contacted", "Trial class", "Enrolled", "Closed"],
    business: ["New inquiry", "Contacted", "Proposal sent", "Signed", "Closed"],
    careers: ["Applied", "Reviewed", "Interview", "Hired", "Closed"],
    contact: ["New message", "Replied", "In progress", "Resolved", "Closed"]
  };
  var FORMS = {
    "membership-inquiry": { label: "Membership inquiry", group: "membership", page: "/membership" },
    "access-247": { label: "24/7 Access request", group: "membership", page: "/247-access" },
    "first-responder-inquiry": { label: "Military & first responder", group: "membership", page: "/first-responder-memberships" },
    "personal-training": { label: "Personal training assessment", group: "training", page: "/personal-training" },
    "online-coaching": { label: "Online coaching", group: "training", page: "/online-coaching" },
    "kaufman-training": { label: "Kaufman Training", group: "training", page: "/kaufman-training" },
    "junior-younan": { label: "Train with Junior Younan", group: "training", page: "/tyg" },
    "train-with-pat": { label: "Train with Pat", group: "training", page: "/trainwithpat" },
    "hyrox": { label: "HYROX", group: "training", page: "/hyrox" },
    "guardian-kids": { label: "Guardian Kids", group: "youth", page: "/guardian-kids" },
    "business": { label: "Business membership", group: "business", page: "/business-memberships" },
    "careers-trainer": { label: "Trainer & instructor application", group: "careers", page: "/careers" },
    "careers-front-desk": { label: "Front desk application", group: "careers", page: "/apply-front-desk" },
    "contact": { label: "Contact", group: "contact", page: "/contact" }
  };
  var TEAM = [
    { email: "alex.morgan@example.com", name: "Alex Morgan", role: "Owner", active: true },
    { email: "taylor.brooks@example.com", name: "Taylor Brooks", role: "Manager", active: true },
    { email: "casey.quinn@example.com", name: "Casey Quinn", role: "Manager", active: true }
  ];
  var KEY = "arch_demo_db_v2";
  var store = (window.CrmStore && window.CrmStore.local) || { getJSON: function (k, d) { return d; }, setJSON: function () {}, del: function () {} };
  var db = null;

  /* Seeded random so the sample data is the same every reset */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function iso(d) { return new Date(d).toISOString(); }
  function dayStr(d) { var x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  function formsOut() {
    var o = {}, over = (db && db.settings && db.settings.stages) || {};
    Object.keys(FORMS).forEach(function (k) { var f = FORMS[k]; o[k] = { label: f.label, group: f.group, page: f.page, stages: (over[k] && over[k].length === 5 ? over[k] : STAGES[f.group]).slice() }; });
    return o;
  }
  function stagesFor(form) { return formsOut()[form] ? formsOut()[form].stages : STAGES.contact; }

  var FIRST = ["Maya", "Chris", "Danielle", "Marcus", "Priya", "Tom", "Gina", "Luis", "Kara", "Devon", "Nicole", "Ryan", "Ava", "Jake", "Sofia", "Ben", "Lauren", "Omar", "Erin", "Vince", "Jasmine", "Matt", "Tara", "Derek", "Hannah", "Nick", "Bianca", "Kevin", "Alyssa", "Sean", "Monica", "Paul", "Rachel", "Anthony", "Kim", "Steve", "Dana", "Joe", "Lena", "Mike"];
  var LAST = ["Alvarez", "Bennett", "Carter", "DeLuca", "Esposito", "Fischer", "Garcia", "Hughes", "Iannone", "Jensen", "Kowalski", "Lombardi", "Moreno", "Nolan", "O'Brien", "Patel", "Quinlan", "Russo", "Santoro", "Turner", "Vitale", "Walsh", "Young", "Zambrano", "Costa", "Marino", "Reilly", "Shah", "Brennan", "Ferraro"];
  var LOC = ["Marlboro", "Freehold", "Eatontown"];
  var SOURCES = ["Google", "Google", "Google", "Direct", "Direct", "Instagram", "Facebook", "Meta ads", "Google ads", "Other search"];
  var FORM_WEIGHTS = [["membership-inquiry", 14], ["personal-training", 10], ["contact", 8], ["access-247", 5], ["first-responder-inquiry", 4], ["guardian-kids", 4], ["hyrox", 3], ["online-coaching", 3], ["kaufman-training", 2], ["train-with-pat", 2], ["junior-younan", 2], ["business", 2], ["careers-trainer", 3], ["careers-front-desk", 2]];
  function pickForm() { var t = 0; FORM_WEIGHTS.forEach(function (f) { t += f[1]; }); var r = rnd() * t; for (var i = 0; i < FORM_WEIGHTS.length; i++) { r -= FORM_WEIGHTS[i][1]; if (r <= 0) return FORM_WEIGHTS[i][0]; } return "contact"; }

  function fieldsFor(form) {
    var loc = pick(LOC);
    switch (form) {
      case "membership-inquiry": var plan = pick(["Open Gym — Month-to-Month", "Unlimited Loyalty — Month-to-Month", "Open Gym — 24/7 Access", "Not sure yet"]); return { plan: plan, location: loc, interest: plan, message: pick(["Do you have a family discount?", "Looking to switch gyms, what's the best time for a tour?", "Is the sauna included with Open Gym?", "", "Can I freeze my membership in the summer?"]) };
      case "access-247": var p2 = pick(["Open Gym — 24/7 Access", "Unlimited Loyalty — 24/7 Access"]); return { plan: p2, location: pick(["Freehold", "Eatontown"]), member: pick(["Yes", "No"]), interest: p2 };
      case "first-responder-inquiry": var sv = pick(["Police", "Fire", "EMS", "Military — active duty", "Military — veteran"]); return { plan: pick(["Open Gym", "Unlimited Loyalty"]), service: sv, interest: sv };
      case "personal-training": var g = pick(["Build strength/muscle", "Lose weight", "Sport performance", "Get back in shape after an injury", "Build confidence in the gym"]); return { training_goal: g, location: loc, currently_working_out: pick(["Yes", "No", "On and off"]), worked_with_trainer: pick(["Yes", "No"]), availability: pick(["Early mornings", "Evenings", "Weekends", "Flexible"]), trainer_preference: pick(["No preference", "Female coach", "Male coach"]), interest: g, additional: pick(["", "Training for a wedding in June.", "Old shoulder injury, cleared by PT."]) };
      case "online-coaching": return { interest: "Online coaching", message: pick(["I travel for work 3 weeks a month and need a plan I can follow anywhere.", "Want help with nutrition and a lifting program.", "Training for my first half marathon."]), member: pick(["Yes", "No"]) };
      case "kaufman-training": return { interest: "Kaufman Training" };
      case "junior-younan": var i2 = pick(["Boxing", "Strength & conditioning", "Both"]); return { interested_in: i2, interest: i2, age: String(16 + Math.floor(rnd() * 30)), goal: pick(["Get in fight shape", "Learn proper technique", "Lose 20 lbs"]), experience: pick(["Beginner", "Some", "Amateur bouts"]) };
      case "train-with-pat": var i3 = pick(["1-on-1 training", "Small group", "Program only"]); return { interested_in: i3, interest: i3 };
      case "hyrox": return { member: pick(["Yes", "No"]), interest: "HYROX" };
      case "guardian-kids": var ag = pick(["Ages 7–10", "Ages 11–14"]); return { age_group: ag, child_ages: pick(["8", "9 and 12", "11", "13", "7"]), parent_membership: pick(["Yes", "No"]), interest: ag, message: pick(["", "My son is shy, is that OK?", "Do you offer sibling pricing?"]) };
      case "business": var bn = pick(["Shore Line Dental", "Route 9 Auto Group", "Monmouth Title Co.", "Bayview Realty", "Hope Rd Physical Therapy"]); return { business_name: bn, interest: bn, additional: pick(["About 25 employees.", "We'd like a corporate rate for 10–15 staff.", "Interested in a wellness challenge for the team."]) };
      case "careers-trainer": var pos = pick(["Personal Trainer", "Group Fitness Instructor", "Boxing Coach"]); return { position: pos, interest: pos, years_experience: pick(["1–2", "3–5", "5+"]), locations: pick(LOC), why_arch: "I've trained here for years and love the community.", resume_url: "" };
      case "careers-front-desk": return { interest: "Front desk", days_available: pick(["Weekdays", "Weekends", "Any"]), locations: pick(LOC), weekends: pick(["Yes", "No"]), start_date: "As soon as possible" };
      case "contact": var tp = pick(["Membership question", "Billing", "Book a tour", "Personal training", "Something else"]); return { topic: tp, location: loc, interest: tp, message: pick(["What are your holiday hours?", "I was double charged this month, can someone call me?", "Can I bring a guest?", "Do you have lockers with locks?", "I left my headphones at the Freehold gym yesterday."]) };
    }
    return {};
  }

  function build() {
    seed = 7;
    var now = Date.now(), recs = [], act = [], tasks = [];
    for (var i = 0; i < 64; i++) {
      var ageDays = Math.pow(rnd(), 1.5) * 75;
      var created = now - ageDays * 86400000 - rnd() * 3600000;
      var form = pickForm(), f = FIRST[Math.floor(rnd() * FIRST.length)], l = LAST[Math.floor(rnd() * LAST.length)];
      var stages = STAGES[FORMS[form].group];
      var extra = fieldsFor(form);
      var phoneOnly = form === "kaufman-training" || form === "hyrox" || form === "first-responder-inquiry";
      var r = { id: uid() + i, createdAt: iso(created), form: form, formLabel: FORMS[form].label, status: stages[0], assignee: "", tags: "",
        name: f + " " + l, first_name: f, last_name: l, email: phoneOnly && rnd() < .6 ? "" : (f + "." + l).toLowerCase().replace(/[^a-z.]/g, "") + "@example.com",
        phone: "(732) 555-0" + String(100 + i).slice(-3), source: pick(SOURCES), page: FORMS[form].page, landing: pick(["/", FORMS[form].page, "/membership", "/free-3-class-pass"]),
        referrer: "", utm_source: "", utm_medium: "", utm_campaign: "", duplicateOf: "", statusAt: iso(created), firstContactedAt: "" };
      if (r.source === "Meta ads") { r.utm_source = "facebook"; r.utm_medium = "paid"; r.utm_campaign = "winter-membership"; }
      if (r.source === "Google ads") { r.utm_source = "google"; r.utm_medium = "cpc"; r.utm_campaign = "monmouth-gym"; }
      Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
      r.contact = [r.email ? "Email" : "", r.phone ? "Phone" : ""].filter(Boolean).join(" + ");
      act.push({ id: uid(), recordId: r.id, at: r.createdAt, by: "website", type: "created", text: "Submitted the " + r.formLabel + " form on " + r.page });
      // progress older records through the pipeline
      var steps = ageDays < 1.2 ? 0 : ageDays < 4 ? (rnd() < .5 ? 1 : 0) : Math.floor(rnd() * 5);
      if (ageDays > 1.2 && steps === 0 && rnd() < .55) steps = 1;
      var by = pick(TEAM).email, t = created;
      if (steps > 0) r.assignee = by;
      for (var s = 1; s <= steps; s++) {
        t += (s === 1 ? (1 + rnd() * 20) * 3600000 : (1 + rnd() * 5) * 86400000);
        if (t > now) break;
        if (s === 1) { r.firstContactedAt = iso(t); act.push({ id: uid(), recordId: r.id, at: iso(t), by: by, type: rnd() < .5 ? "email" : "note", text: rnd() < .5 ? "Emailed using \"" + (form.indexOf("careers") === 0 ? "Application received" : "Membership inquiry follow-up") + "\"" : pick(["Called, left a voicemail.", "Spoke on the phone, very interested.", "Texted back and forth, coming in this week."]) }); }
        act.push({ id: uid(), recordId: r.id, at: iso(t + 60000), by: by, type: "stage", text: "Stage: " + stages[s - 1] + " → " + stages[s] });
        r.status = stages[s]; r.statusAt = iso(t + 60000);
      }
      if (rnd() < .18) r.tags = pick(["hot", "family", "follow up in spring", "referral", "hot, referral"]);
      recs.push(r);
    }
    // a couple of duplicates
    [3, 9].forEach(function (ix) {
      var o = recs[ix]; if (!o.email) return;
      var d = JSON.parse(JSON.stringify(o)); d.id = uid() + "d" + ix; d.createdAt = iso(Date.parse(o.createdAt) + 2 * 86400000); if (Date.parse(d.createdAt) > now) d.createdAt = iso(now - 3600000);
      d.status = stagesFor(o.form)[0]; d.statusAt = d.createdAt; d.duplicateOf = o.id; d.assignee = ""; d.firstContactedAt = ""; d.message = "Following up on my earlier message — still interested!";
      recs.push(d); act.push({ id: uid(), recordId: d.id, at: d.createdAt, by: "website", type: "created", text: "Submitted the " + d.formLabel + " form on " + d.page });
    });
    recs.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    var open = recs.filter(function (r) { return r.status !== stagesFor(r.form)[4]; });
    var titles = ["Call back about pricing", "Confirm tour time", "Send PT package options", "Follow up after trial class", "Schedule interview", "Check in after first week"];
    for (var k = 0; k < 9; k++) {
      var rr = open[(k * 5) % open.length];
      tasks.push({ id: uid() + k, title: titles[k % titles.length] + (k > 5 ? "" : " — " + rr.first_name), due: dayStr(now + (k - 3) * 86400000), assignee: TEAM[k % 3].email, recordId: k > 6 ? "" : rr.id, done: k === 0 || k === 8, createdAt: iso(now - 5 * 86400000) });
    }
    tasks[7].title = "Restock recovery room towels"; tasks[8].title = "Post holiday hours";
    var q = [
      { id: uid() + "q1", createdAt: iso(now - 2 * 86400000), form: "contact", reason: "Banned word: seo services", payload: JSON.stringify({ first_name: "Web", last_name: "Growth", email: "offers@example.com", message: "We offer SEO services to rank your gym #1 on Google..." }) },
      { id: uid() + "q2", createdAt: iso(now - 9 * 3600000), form: "membership-inquiry", reason: "Too many links (4)", payload: JSON.stringify({ first_name: "Lisa", last_name: "Tran", email: "lisa.tran@example.com", phone: "(732) 555-0177", plan: "Open Gym — Month-to-Month", location: "Freehold", message: "Saw your posts at http://a.example http://b.example http://c.example http://d.example — what's the price?" }) }
    ];
    return {
      v: 2, records: recs, activity: act, tasks: tasks, team: TEAM.slice(), quarantine: q,
      templates: [
        { id: "t1", name: "Membership inquiry follow-up", subject: "Your ARCH Training membership", body: "Hi {{firstName}},\n\nThanks for reaching out about a membership at {{business}}! Every membership includes all three of our gyms (Marlboro, Freehold and Eatontown) plus the private recovery room with infrared sauna.\n\nWhen works for you to come in for a quick tour? We can get you set up the same day.\n\nTalk soon,\nThe {{business}} team\n{{phone}}" },
        { id: "t2", name: "Book a tour", subject: "Come see the gym", body: "Hi {{firstName}},\n\nWe'd love to show you around. You can pick a time that works for you here: https://calendly.com/claudiaaddison\n\nOr just reply with a day and time and we'll make it happen.\n\nSee you soon,\n{{business}}\n{{phone}}" },
        { id: "t3", name: "Personal training assessment", subject: "Your free assessment at ARCH Training", body: "Hi {{firstName}},\n\nThanks for requesting a free personal training assessment. I've read through your answers and we have a coach who fits your goals.\n\nWhat days and times work best this week? The assessment takes about 45 minutes.\n\n{{business}}\n{{phone}}" },
        { id: "t4", name: "Guardian Kids", subject: "Guardian Kids at ARCH Eatontown", body: "Hi {{firstName}},\n\nThanks for your interest in Guardian Kids! Classes run Tuesdays, Thursdays and Saturdays at ARCH Training Eatontown, split into ages 7–10 and 11–14.\n\nWould your child like to try a class this week?\n\n{{business}}\n{{phone}}" },
        { id: "t5", name: "Application received", subject: "Your application to ARCH Training", body: "Hi {{firstName}},\n\nThanks for applying to join the team at {{business}}. We've received your application and will be in touch if it's a fit.\n\n{{business}}" }
      ],
      settings: { notifications: { all: [], forms: {} }, digest: { enabled: true, hour: 7, exclude: [] }, spam: { words: ["viagra", "casino", "crypto investment", "seo services", "backlinks", "loan offer", "bitcoin", "forex"], maxLinks: 2 }, stages: {} },
      analytics: buildAnalytics(now),
      audit: []
    };
  }

  function buildAnalytics(now) {
    var rows = [], pages = [["/", 30], ["/membership", 14], ["/free-3-class-pass", 12], ["/classes", 9], ["/personal-training", 7], ["/trainers", 7], ["/freehold", 5], ["/marlboro", 5], ["/eatontown", 5], ["/247-access", 4], ["/hyrox", 3], ["/contact", 3], ["/guardian-kids", 2], ["/careers", 2]];
    var srcs = [["Google", 46], ["Direct", 22], ["Instagram", 10], ["Meta ads", 9], ["Facebook", 5], ["Google ads", 5], ["Other search", 3]];
    var devs = [["mobile", 68], ["desktop", 26], ["tablet", 6]];
    for (var d = 120; d >= 0; d--) {
      var date = dayStr(now - d * 86400000), dow = new Date(now - d * 86400000).getDay();
      var base = (120 + (120 - d) * .6) * (dow === 0 || dow === 6 ? .75 : 1) * (.85 + rnd() * .3);
      var sessions = Math.round(base), views = Math.round(base * (2.1 + rnd() * .5));
      rows.push({ date: date, views: views, sessions: sessions, calls: Math.round(sessions * .045 * (.6 + rnd() * .8)), emails: Math.round(sessions * .006 * (.5 + rnd())), outbound: Math.round(sessions * .07), formStarts: Math.round(sessions * .05), formSubmits: Math.round(sessions * .018 * (.6 + rnd() * .8)) });
    }
    return { daily: rows, pages: pages, sources: srcs, devices: devs, countries: [["US", 97], ["CA", 1], ["GB", 1], ["Other", 1]] };
  }

  function save() { store.setJSON(KEY, db); }
  function load() {
    db = store.getJSON(KEY, null);
    if (!db || db.v !== 2) { db = build(); }
    // Bring in any submissions made on the site while in demo mode.
    var inbox = store.getJSON("arch_demo_inbox", []);
    if (inbox.length) {
      inbox.forEach(function (p) { try { ingest(p); } catch (e) {} });
      store.setJSON("arch_demo_inbox", []);
    }
    save();
  }

  function ingest(p) {
    var form = p.form, def = FORMS[form]; if (!def) return;
    var first = p.first_name || p.parent_first_name || "", last = p.last_name || p.parent_last_name || "";
    var r = { id: uid(), createdAt: p.submittedAt || iso(Date.now()), form: form, formLabel: def.label, status: stagesFor(form)[0], assignee: "", tags: "", duplicateOf: "", firstContactedAt: "" };
    Object.keys(p).forEach(function (k) { if (["form", "formLabel", "form_name", "form_label", "origin", "submittedAt", "file", "website"].indexOf(k) < 0) r[k] = String(p[k]).slice(0, 5000); });
    r.first_name = first; r.last_name = last; r.name = (first + " " + last).trim() || "Website visitor";
    r.email = String(p.email || "").toLowerCase(); r.statusAt = r.createdAt;
    r.interest = p.plan || p.trainer || p.training_goal || p.topic || p.position || p.age_group || p.interested_in || p.business_name || p.service || def.label;
    r.message = p.message || p.additional || p.goal || p.why_arch || "";
    r.source = p.utm_source || (p.referrer ? "Referral" : "Direct");
    r.contact = [r.email ? "Email" : "", p.phone ? "Phone" : ""].filter(Boolean).join(" + ");
    if (p.file) r.resume_url = "";
    var dup = db.records.filter(function (x) { return x.form === form && ((r.email && x.email === r.email) || (!r.email && p.phone && String(x.phone).replace(/\D/g, "") === String(p.phone).replace(/\D/g, ""))); })[0];
    if (dup) r.duplicateOf = dup.duplicateOf || dup.id;
    db.records.unshift(r);
    db.activity.push({ id: uid(), recordId: r.id, at: r.createdAt, by: "website", type: "created", text: "Submitted the " + def.label + " form on " + (r.page || def.page) + (p.file ? " (with " + (p.file.name || "a file") + ")" : "") });
  }

  function log(id, by, type, text) { db.activity.push({ id: uid(), recordId: id, at: iso(Date.now()), by: by, type: type, text: text }); }
  function find(id) { return db.records.filter(function (r) { return r.id === id; })[0]; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  var me = null, OWNER_ONLY = ["settingsSave", "teamSave", "quarantineList", "quarantineApprove", "quarantineRemove", "privacyExport", "privacyErase", "signOutEveryone", "remove"];

  function update(id, b) {
    var r = find(id); if (!r) return { ok: false, message: "Record not found." };
    var st = stagesFor(r.form), changes = [];
    if (b.status != null && b.status !== r.status) {
      if (st.indexOf(b.status) < 0) return { ok: false, message: "Unknown stage." };
      changes.push(["stage", "Stage: " + r.status + " → " + b.status]);
      if (!r.firstContactedAt && st.indexOf(b.status) > 0) r.firstContactedAt = iso(Date.now());
      r.status = b.status; r.statusAt = iso(Date.now());
    }
    if (b.assignee != null && b.assignee !== r.assignee) { changes.push(["assign", b.assignee ? "Assigned to " + b.assignee : "Unassigned"]); r.assignee = b.assignee; }
    if (b.tags != null && b.tags !== r.tags) { changes.push(["tags", "Tags: " + (b.tags || "none")]); r.tags = b.tags; }
    if (b.duplicateOf != null && b.duplicateOf !== r.duplicateOf) { changes.push(["duplicate", b.duplicateOf ? "Marked as duplicate" : "Marked as not a duplicate"]); r.duplicateOf = b.duplicateOf; }
    if (b.emailed) {
      changes.push(["email", "Emailed" + (b.emailed.template ? " using \"" + b.emailed.template + "\"" : "") + (b.emailed.subject ? ": " + b.emailed.subject : "")]);
      if (!r.firstContactedAt) r.firstContactedAt = iso(Date.now());
      if (r.status === st[0]) { changes.push(["stage", "Stage: " + r.status + " → " + st[1]]); r.status = st[1]; r.statusAt = iso(Date.now()); }
    }
    changes.forEach(function (c) { log(id, me.email, c[0], c[1]); });
    if (b.note) log(id, me.email, "note", String(b.note).slice(0, 4000));
    return { ok: true, record: clone(r) };
  }

  function summary(days) {
    var now = Date.now(), from = dayStr(now - (days - 1) * 86400000);
    var rows = db.analytics.daily.filter(function (r) { return r.date >= from; });
    var sum = function (k) { return rows.reduce(function (a, r) { return a + (r[k] || 0); }, 0); };
    var sessions = sum("sessions"), views = sum("views");
    var share = function (list, total) { var t = list.reduce(function (a, x) { return a + x[1]; }, 0); return list.map(function (x) { return { label: x[0], value: Math.round(total * x[1] / t) }; }); };
    var startIso = iso(now - (days - 1) * 86400000 - (now % 86400000));
    var recs = db.records.filter(function (r) { return r.createdAt >= iso(now - days * 86400000); });
    var forms = formsOut();
    var replied = recs.filter(function (r) { return r.firstContactedAt; });
    var avg = replied.length ? replied.reduce(function (a, r) { return a + (Date.parse(r.firstContactedAt) - Date.parse(r.createdAt)); }, 0) / replied.length / 3600000 : null;
    var names = ["New", "Contacted", "Booked / in progress", "Won", "Closed"], by = {};
    recs.forEach(function (r) { var i = forms[r.form].stages.indexOf(r.status); var n = names[i < 0 ? 0 : i]; by[n] = (by[n] || 0) + 1; });
    return { ok: true, days: days, demo: true,
      site: { views: views, sessions: sessions, calls: sum("calls"), emails: sum("emails"), outbound: sum("outbound"), formStarts: sum("formStarts"), formSubmits: sum("formSubmits") },
      series: rows.map(function (r) { return { date: r.date, views: r.views, sessions: r.sessions }; }),
      pages: share(db.analytics.pages, views), sources: share(db.analytics.sources, sessions), devices: share(db.analytics.devices, sessions), countries: share(db.analytics.countries, sessions),
      leads: { total: recs.length, replied: replied.length, avgFirstReplyHours: avg, won: recs.filter(function (r) { return forms[r.form].stages.indexOf(r.status) === 3; }).length,
        byStage: names.filter(function (n) { return by[n]; }).map(function (n) { return { label: n, value: by[n] }; }) } };
  }

  function handle(a, b) {
    b = b || {};
    if (!db) load();
    if (a === "requestLink") return { ok: true, demo: true, message: "Demo mode: no email is sent." };
    if (a === "redeem" || a === "demoSignIn") {
      var who = b.role === "Manager" ? db.team.filter(function (m) { return m.role === "Manager" && m.active; })[0] : db.team.filter(function (m) { return m.role === "Owner" && m.active; })[0];
      me = clone(who || TEAM[0]);
      return { ok: true, token: "demo-" + me.role.toLowerCase(), expires: Date.now() + 12 * 3600000, me: me };
    }
    if (!b.token || String(b.token).indexOf("demo-") !== 0) return { ok: false, error: "auth", message: "Please sign in again." };
    var role = b.token === "demo-manager" ? "Manager" : "Owner";
    me = clone(db.team.filter(function (m) { return m.role === role && m.active; })[0] || TEAM[0]);
    if (OWNER_ONLY.indexOf(a) > -1 && me.role !== "Owner") return { ok: false, error: "forbidden", message: "Only Owners can do that." };
    if (a === "bulk" && b.op === "delete" && me.role !== "Owner") return { ok: false, error: "forbidden", message: "Only Owners can delete records." };
    var res = run(a, b);
    if (res && res.ok && ["me", "list", "templatesList", "settingsGet", "teamList", "quarantineList", "analyticsSummary"].indexOf(a) < 0) save();
    return res;
  }

  function run(a, b) {
    switch (a) {
      case "me": return { ok: true, me: me };
      case "logout": return { ok: true };
      case "list": return { ok: true, me: me, records: clone(db.records), activity: clone(db.activity), tasks: clone(db.tasks), team: clone(db.team), forms: formsOut() };
      case "update": return update(b.id, b);
      case "bulk":
        (b.ids || []).forEach(function (id) {
          if (b.op === "status") update(id, { status: b.value });
          else if (b.op === "assign") update(id, { assignee: b.value });
          else if (b.op === "tag") { var r = find(id); if (!r) return; var t = String(r.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); if (t.indexOf(b.value) < 0) t.push(b.value); update(id, { tags: t.join(", ") }); }
          else if (b.op === "delete") run("remove", { id: id });
        });
        return { ok: true, count: (b.ids || []).length };
      case "remove":
        db.records = db.records.filter(function (r) { return r.id !== b.id; });
        db.activity = db.activity.filter(function (x) { return x.recordId !== b.id; });
        db.tasks = db.tasks.filter(function (x) { return x.recordId !== b.id; });
        return { ok: true };
      case "merge": {
        var dup = find(b.id), main = find(b.into); if (!dup || !main) return { ok: false, message: "Record not found." };
        var tags = String(main.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
        String(dup.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); });
        main.tags = tags.join(", ");
        Object.keys(dup).forEach(function (k) { if (!main[k] && dup[k] && ["id", "duplicateOf", "createdAt", "status", "statusAt"].indexOf(k) < 0) main[k] = dup[k]; });
        db.activity.forEach(function (x) { if (x.recordId === b.id) x.recordId = b.into; });
        db.tasks.forEach(function (x) { if (x.recordId === b.id) x.recordId = b.into; });
        log(b.into, me.email, "merge", "Merged a later " + dup.formLabel + " submission from " + new Date(dup.createdAt).toLocaleDateString() + (dup.message ? ": \"" + String(dup.message).slice(0, 300) + "\"" : ""));
        db.records = db.records.filter(function (r) { return r.id !== b.id; });
        return { ok: true, record: clone(main) };
      }
      case "taskSave": {
        var t = b.task || {}; if (!String(t.title || "").trim()) return { ok: false, message: "Add a title." };
        var row = { id: t.id || uid(), title: String(t.title).slice(0, 200), due: t.due || "", assignee: t.assignee || "", recordId: t.recordId || "", done: !!t.done, createdAt: t.createdAt || iso(Date.now()) };
        var ix = db.tasks.map(function (x) { return x.id; }).indexOf(row.id);
        if (ix > -1) { if (row.recordId && row.done && !db.tasks[ix].done) log(row.recordId, me.email, "task", "Task completed: " + row.title); db.tasks[ix] = row; }
        else { db.tasks.push(row); if (row.recordId) log(row.recordId, me.email, "task", "Task added: " + row.title + (row.due ? " (due " + row.due + ")" : "")); }
        return { ok: true, task: clone(row) };
      }
      case "taskRemove": db.tasks = db.tasks.filter(function (x) { return x.id !== b.id; }); return { ok: true };
      case "templatesList": return { ok: true, templates: clone(db.templates) };
      case "templateSave": {
        var tp = b.template || {}; if (!String(tp.name || "").trim()) return { ok: false, message: "Name the template." };
        var trow = { id: tp.id || uid(), name: tp.name, subject: tp.subject || "", body: tp.body || "" };
        var ti = db.templates.map(function (x) { return x.id; }).indexOf(trow.id);
        if (ti > -1) db.templates[ti] = trow; else db.templates.push(trow);
        return { ok: true, template: clone(trow) };
      }
      case "templateRemove": db.templates = db.templates.filter(function (x) { return x.id !== b.id; }); return { ok: true };
      case "settingsGet": return { ok: true, settings: clone(db.settings), forms: formsOut() };
      case "settingsSave": Object.keys(b.settings || {}).forEach(function (k) { db.settings[k] = b.settings[k]; }); return { ok: true, settings: clone(db.settings), forms: formsOut() };
      case "teamList": return { ok: true, team: clone(db.team) };
      case "teamSave": {
        var m = b.member || {}, email = String(m.email || "").toLowerCase().trim();
        if (!/@/.test(email)) return { ok: false, message: "Enter an email." };
        if (email === me.email && (m.role !== "Owner" || m.active === false)) return { ok: false, message: "You can't remove your own Owner access." };
        var row2 = { email: email, name: m.name || "", role: m.role === "Owner" ? "Owner" : "Manager", active: m.active !== false };
        var mi = db.team.map(function (x) { return x.email; }).indexOf(email);
        if (mi > -1) db.team[mi] = row2; else db.team.push(row2);
        return { ok: true, team: clone(db.team) };
      }
      case "quarantineList": return { ok: true, items: clone(db.quarantine) };
      case "quarantineApprove": {
        var q = db.quarantine.filter(function (x) { return x.id === b.id; })[0]; if (!q) return { ok: false, message: "Not found." };
        var p = JSON.parse(q.payload || "{}"); p.form = q.form; p.submittedAt = q.createdAt; ingest(p);
        log(db.records[0].id, me.email, "created", "Approved from spam quarantine");
        db.quarantine = db.quarantine.filter(function (x) { return x.id !== b.id; });
        return { ok: true, record: clone(db.records[0]) };
      }
      case "quarantineRemove": db.quarantine = db.quarantine.filter(function (x) { return x.id !== b.id; }); return { ok: true };
      case "privacyExport": {
        var em = String(b.email || "").toLowerCase().trim(); if (!em) return { ok: false, message: "Enter an email." };
        var rs = db.records.filter(function (r) { return r.email === em; }), ids = rs.map(function (r) { return r.id; });
        return { ok: true, export: { email: em, exportedAt: iso(Date.now()), records: clone(rs), activity: db.activity.filter(function (x) { return ids.indexOf(x.recordId) > -1; }), tasks: db.tasks.filter(function (x) { return ids.indexOf(x.recordId) > -1; }) } };
      }
      case "privacyErase": {
        if (b.confirm !== "ERASE") return { ok: false, message: "Type ERASE to confirm." };
        var e2 = String(b.email || "").toLowerCase().trim(); if (!e2) return { ok: false, message: "Enter an email." };
        var ids2 = db.records.filter(function (r) { return r.email === e2; }).map(function (r) { return r.id; });
        db.records = db.records.filter(function (r) { return r.email !== e2; });
        db.activity = db.activity.filter(function (x) { return ids2.indexOf(x.recordId) < 0; });
        db.tasks = db.tasks.filter(function (x) { return ids2.indexOf(x.recordId) < 0; });
        return { ok: true, erased: ids2.length };
      }
      case "signOutEveryone": return { ok: true };
      case "analyticsSummary": return summary(Number(b.days) || 30);
    }
    return { ok: false, error: "Unknown action" };
  }

  window.ArchCrmDemo = {
    call: function (a, b) {
      return new Promise(function (resolve, reject) { setTimeout(function () { try { resolve(handle(a, b)); } catch (e) { reject(e); } }, 120 + Math.random() * 180); });
    },
    reset: function () { store.del(KEY); db = null; load(); },
    forms: function () { if (!db) load(); return formsOut(); }
  };
})();
