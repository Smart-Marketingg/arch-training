/* ARCH Training — runtime configuration. Edit this file only; no rebuild needed.
   Every page loads it before tracking.js and site.js. */
window.ARCH_CONFIG = {
  /* Tracking IDs (to be supplied). Leave empty and the tag never loads. */
  metaPixelId: "",          // e.g. "123456789012345"
  ga4Id: "",                // e.g. "G-XXXXXXXXXX"

  /* Which on-site form submissions count as a Meta "Lead". All successful form submissions
     send GA4 "generate_lead" with a form_name. Others send a Meta custom "InquirySubmitted". */
  metaLeadForms: ["membership-inquiry", "first-responder-inquiry", "personal-training", "kaufman-training", "train-with-pat", "junior-younan", "online-coaching", "hyrox", "business", "guardian-kids", "contact"],

  /* Free 3 Class Pass (WellnessLiving widget) conversion confirmation.
     "thankyou": fire Lead on /free-3-class-pass-thank-you, only when the visitor came from the pass page
                 in the same session (set the widget's post-submit redirect to that URL in WellnessLiving).
     "message":  fire Lead when the widget posts one of wlLeadEvents (names confirmed with debug: true).
     "off":      never fire. */
  freePassConfirm: "thankyou",
  wlLeadEvents: [],

  /* true logs every tracking call and every WellnessLiving widget message to the console. */
  debug: false
};

/* Client Manager (CRM) connection.
   endpoint: the Google Apps Script web app URL (ends in /exec). See SETUP-GUIDE.md (CRM setup package), steps 3 and 4.
   Leave it empty and the site runs in DEMO MODE: forms still work and go to the thank-you page,
   but submissions stay in the visitor's browser, and /admin shows sample data. */
window.SITE_CONFIG = {
  endpoint: "https://script.google.com/macros/s/AKfycbxqnWb652V7_Z5NWHXAYKiIKxjyJNRD07AA4tS4tTk5oKGLHStEzs1y26zmeGJjLAo/exec",
  businessName: "ARCH Training",
  siteUrl: "https://www.arch-training.com",
  phone: "(732) 395-9997"
};
