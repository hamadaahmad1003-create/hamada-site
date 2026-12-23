/* ============================================================================
   بوابة تسجيل — معمل الأدوات  |  موقع حمادة أحمد
   ----------------------------------------------------------------------------
   ملف واحد مستقل: بيبني الستايل والواجهة بنفسه، مش محتاج أي ملف تاني.
   الاستخدام: سطر واحد جوه <head> في الصفحة اللي عايز تقفلها:

       <script src="signup-gate.js"></script>

   التسجيل بيروح على Google Sheet في حساب حمادة عن طريق Apps Script
   (apps-script/Code.gs). وFormSubmit بيفضل خط احتياطي لو الشيت وقع.

   سلوك البوابة:
   • زائر سجّل قبل كده على نفس الجهاز → الصفحة بتفتح عادي.
   • أول مرة → الصفحة مقفولة وفيه فورم اسم + إيميل.
   • بعد الإرسال → المعمل بيفتح فورًا، والإرسال بيكمل في الخلفية.
   • لو الإرسال فشل بأي شكل → المعمل بيفتح برضه، والمحاولة بتتحفظ محليًا.
   ============================================================================ */

/* ⬇⬇⬇  الإعدادات — المكان الوحيد اللي بيتعدل  ⬇⬇⬇ */

/* لينك الـWeb App بتاع Apps Script (بينتهي بـ /exec). فاضي = مفيش شيت. */
var SIGNUP_SHEET_URL = "https://script.google.com/macros/s/AKfycby3FLhee5amo1mmtW3xGqn_GRXzx-liqnP0jgNaRV79AhccxPMQk6VTNF2kmRpceCMx/exec";

/* نفس المفتاح اللي في apps-script/Code.gs */
var SIGNUP_SHARED_KEY = "ha-lab-2026";

/* الخط الاحتياطي: FormSubmit على الإيميل ده لو الشيت فشل */
var SIGNUP_EMAIL = "hamada.wta@gmail.com";

/* ⬆⬆⬆  خلاص، مفيش حاجة تانية تتعدل  ⬆⬆⬆ */

(function () {
  "use strict";

  var STORAGE_KEY   = "ha_lab_signup_v1";
  var LOCK_CLASS    = "ha-gate-locked";
  var FORM_ENDPOINT = "https://formsubmit.co/";
  var SHEET_TIMEOUT = 30000;

  /* ---- لغة الواجهة: تتبع نفس مفتاح لغة الموقع (ha_lang) ---- */
  var isEn = false;
  try {
    var q = new URLSearchParams(location.search).get("lang");
    isEn = q ? q === "en" : localStorage.getItem("ha_lang") === "en";
  } catch (e) { isEn = false; }

  var T = isEn ? {
    title: "Before you open the lab",
    sub: "Two fields and the tools open straight away. We use them only to send you new tools and courses.",
    name: "Name",
    email: "Email",
    btn: "Open the lab",
    nameErr: "Write your name.",
    emailErr: "Write a valid email.",
    note: "You won't be asked again on this device."
  } : {
    title: "قبل ما تدخل المعمل",
    sub: "خانتين بس والمعمل هيفتح على طول. بنستخدمهم عشان نوصلك بالأدوات والكورسات الجديدة.",
    name: "الاسم",
    email: "الإيميل",
    btn: "ادخل المعمل",
    nameErr: "اكتب اسمك.",
    emailErr: "اكتب إيميل صحيح.",
    note: "مش هتتسأل تاني على الجهاز ده."
  };

  /* ====================== الإرسال ====================== */

  /* POST JSON على Apps Script. الـContent-Type نص عادي عشان نتجنب
     الـpreflight، والرد بيرجع JSON مقروء. */
  function postJson(payload) {
    if (!SIGNUP_SHEET_URL) {
      return Promise.reject(new Error("SIGNUP_SHEET_URL فاضي"));
    }
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, SHEET_TIMEOUT);

    return fetch(SIGNUP_SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return { ok: false }; });
    }).then(function (json) {
      return !!(json && json.ok);
    }).catch(function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  /* الخط الاحتياطي: فورم مخفي جوه iframe على FormSubmit.
     من غير fetch ومن غير CORS، فمفيش حاجة تقدر تعطّل فتح المعمل. */
  function postToFormSubmit(rec) {
    if (!SIGNUP_EMAIL) return;

    var frameName = "ha-gate-sink";
    var iframe = document.createElement("iframe");
    iframe.name = frameName;
    iframe.title = "";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";

    var form = document.createElement("form");
    form.action = FORM_ENDPOINT + SIGNUP_EMAIL;
    form.method = "POST";
    form.target = frameName;
    form.style.display = "none";
    form.setAttribute("accept-charset", "UTF-8");

    function hidden(name, value) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }

    hidden("name", rec.name);
    hidden("email", rec.email);
    hidden("_subject", "تسجيل جديد — معمل الأدوات");
    hidden("_template", "table");
    hidden("_captcha", "false");

    document.body.appendChild(iframe);
    document.body.appendChild(form);

    try { form.submit(); } catch (e) {}

    setTimeout(function () {
      try { if (form.parentNode) form.parentNode.removeChild(form); } catch (e) {}
      try { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); } catch (e) {}
    }, 20000);
  }

  /* ---- واجهة للأدوات: إرسال تقرير PDF على إيميل الزائر ----
     الاستخدام من أي صفحة:
       HALab.sendReport({ email: "x@y.com", name: "...", tool: "خطة العينات AQL",
                          pdfBase64: "...", filename: "aql.pdf" })
     بترجع Promise بـ true/false. */
  window.HALab = window.HALab || {};
  window.HALab.sendReport = function (opts) {
    opts = opts || {};
    return postJson({
      action: "report",
      key: SIGNUP_SHARED_KEY,
      to: opts.email || "",
      name: opts.name || "",
      tool: opts.tool || "",
      filename: opts.filename || "report.pdf",
      pdfBase64: opts.pdfBase64 || ""
    });
  };

  /* ---- السجل المحلي ---- */
  function readRecord() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      return rec && rec.email ? rec : null;
    } catch (e) { return null; }
  }

  function writeRecord(rec) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rec)); } catch (e) {}
  }

  if (readRecord()) return; /* مسجّل → الصفحة مفتوحة ومفيش أي تدخل */

  /* ====================== القفل قبل الرسم ====================== */

  var css = ""
    + "html." + LOCK_CLASS + "{overflow:hidden!important}"
    + "html." + LOCK_CLASS + " body>*:not(#ha-gate-root){visibility:hidden!important}"
    + "#ha-gate-root{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;"
    + "justify-content:center;padding:20px;box-sizing:border-box;"
    + "background:radial-gradient(120% 120% at 50% 0%,#0d2340 0%,#06111f 60%,#040d17 100%);"
    + "font-family:'Tajawal','Segoe UI',Tahoma,'Noto Kufi Arabic',system-ui,-apple-system,sans-serif;"
    + "color:#e9eef6;-webkit-font-smoothing:antialiased}"
    + "#ha-gate-root *{box-sizing:border-box}"
    + "#ha-gate-root .ha-gate-card{width:100%;max-width:430px;background:#0b1c30;"
    + "border:1px solid rgba(250,173,53,.22);border-radius:18px;padding:26px 24px 22px;"
    + "box-shadow:0 24px 60px rgba(0,0,0,.55);text-align:start}"
    + "#ha-gate-root .ha-gate-mark{width:44px;height:44px;border-radius:12px;display:flex;"
    + "align-items:center;justify-content:center;font-weight:800;letter-spacing:.5px;"
    + "background:linear-gradient(135deg,#faad35,#e08a12);color:#06111f;font-size:16px;margin-block-end:16px}"
    + "#ha-gate-root h2{margin:0 0 8px;font-size:22px;line-height:1.35;font-weight:800;color:#fff}"
    + "#ha-gate-root .ha-gate-sub{margin:0 0 20px;font-size:14px;line-height:1.7;color:#9db0c8}"
    + "#ha-gate-root label{display:block;margin-block-end:14px;font-size:13px;font-weight:700;color:#c8d5e6}"
    + "#ha-gate-root input{display:block;width:100%;margin-block-start:7px;padding:12px 14px;"
    + "font:inherit;font-size:15px;color:#fff;background:#08172a;border:1px solid #22405f;"
    + "border-radius:11px;outline:none;transition:border-color .15s,box-shadow .15s}"
    + "#ha-gate-root input:focus{border-color:#faad35;box-shadow:0 0 0 3px rgba(250,173,53,.16)}"
    + "#ha-gate-root input[dir=ltr]{text-align:left}"
    + "#ha-gate-root .ha-gate-err{margin:0 0 12px;font-size:13px;font-weight:700;color:#ff9b9b}"
    + "#ha-gate-root button{width:100%;margin-block-start:4px;padding:13px 16px;font:inherit;"
    + "font-size:15px;font-weight:800;color:#06111f;background:linear-gradient(135deg,#faad35,#f0a01f);"
    + "border:0;border-radius:11px;cursor:pointer;transition:transform .1s,filter .15s}"
    + "#ha-gate-root button:hover{filter:brightness(1.06)}"
    + "#ha-gate-root button:active{transform:translateY(1px)}"
    + "#ha-gate-root .ha-gate-note{margin:14px 0 0;font-size:12px;line-height:1.6;color:#7e93ad;text-align:center}"
    + "@media (max-width:420px){#ha-gate-root h2{font-size:20px}#ha-gate-root .ha-gate-card{padding:22px 18px 18px}}";

  var styleEl = document.createElement("style");
  styleEl.id = "ha-gate-style";
  styleEl.appendChild(document.createTextNode(css));
  (document.head || document.documentElement).appendChild(styleEl);
  document.documentElement.className += (document.documentElement.className ? " " : "") + LOCK_CLASS;

  /* ====================== الفورم ====================== */

  var root = null;

  function build() {
    if (root || !document.body) return;

    root = document.createElement("div");
    root.id = "ha-gate-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "ha-gate-title");
    root.setAttribute("dir", isEn ? "ltr" : "rtl");

    var card = document.createElement("div");
    card.className = "ha-gate-card";

    var mark = document.createElement("div");
    mark.className = "ha-gate-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "HA";

    var h2 = document.createElement("h2");
    h2.id = "ha-gate-title";
    h2.textContent = T.title;

    var sub = document.createElement("p");
    sub.className = "ha-gate-sub";
    sub.textContent = T.sub;

    var form = document.createElement("form");
    form.setAttribute("novalidate", "novalidate");

    function field(labelText, type, name, dir) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(labelText));
      var input = document.createElement("input");
      input.type = type;
      input.name = name;
      input.autocomplete = name;
      if (dir) input.setAttribute("dir", dir);
      input.required = true;
      label.appendChild(input);
      form.appendChild(label);
      return input;
    }

    var nameInput = field(T.name, "text", "name");
    var emailInput = field(T.email, "email", "email", "ltr");

    var err = document.createElement("p");
    err.className = "ha-gate-err";
    err.setAttribute("role", "alert");
    err.hidden = true;
    form.appendChild(err);

    var btn = document.createElement("button");
    btn.type = "submit";
    btn.textContent = T.btn;
    form.appendChild(btn);

    var note = document.createElement("p");
    note.className = "ha-gate-note";
    note.textContent = T.note;
    form.appendChild(note);

    card.appendChild(mark);
    card.appendChild(h2);
    card.appendChild(sub);
    card.appendChild(form);
    root.appendChild(card);
    document.body.appendChild(root);

    /* ---- الفتح: في كل الأحوال ---- */
    function openLab() {
      document.documentElement.className = document.documentElement.className
        .replace(new RegExp("(^|\\s)" + LOCK_CLASS + "(\\s|$)"), " ")
        .replace(/\s+/g, " ").trim();
      if (root && root.parentNode) root.parentNode.removeChild(root);
      root = null;
    }

    function fail(msg) {
      err.textContent = msg;
      err.hidden = false;
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      err.hidden = true;

      var name = (nameInput.value || "").trim();
      var email = (emailInput.value || "").trim();

      if (!name) { fail(T.nameErr); nameInput.focus(); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        fail(T.emailErr); emailInput.focus(); return;
      }

      var rec = {
        name: name,
        email: email,
        at: new Date().toISOString(),
        sent: false,
        via: ""
      };
      writeRecord(rec); /* المحاولة بتتحفظ قبل أي شبكة */

      /* المعمل بيفتح فورًا. الإرسال مش شرط لفتحه. */
      openLab();

      if (!SIGNUP_SHEET_URL && !SIGNUP_EMAIL) {
        try { console.warn("[signup-gate] مفيش وجهة إرسال مضبوطة — التسجيل اتحفظ محليًا بس."); } catch (e) {}
        return;
      }

      /* ١) الشيت  ٢) ولو وقع → FormSubmit */
      if (SIGNUP_SHEET_URL) {
        postJson({
          action: "signup",
          key: SIGNUP_SHARED_KEY,
          name: name,
          email: email,
          page: location.pathname,
          ref: document.referrer || "",
          ua: navigator.userAgent || ""
        }).then(function (ok) {
          rec.sent = ok;
          rec.via = "sheet";
          rec.checkedAt = new Date().toISOString();
          writeRecord(rec);
          if (!ok) postToFormSubmit(rec); /* الشيت ردّ بفشل */
        }).catch(function () {
          rec.via = "formsubmit";
          rec.checkedAt = new Date().toISOString();
          writeRecord(rec);
          postToFormSubmit(rec); /* الشيت مش متاح */
        });
      } else {
        rec.via = "formsubmit";
        writeRecord(rec);
        postToFormSubmit(rec);
      }
    });

    try { nameInput.focus(); } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
