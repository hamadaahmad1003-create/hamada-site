/* ============================================================================
   بوابة تسجيل — معمل الأدوات  |  موقع حمادة أحمد
   ----------------------------------------------------------------------------
   ملف واحد مستقل: بيبني الستايل والواجهة بنفسه، مش محتاج أي ملف تاني.
   الاستخدام: سطر واحد جوه <head> في الصفحة اللي عايز تقفلها:

       <script src="signup-gate.js"></script>

   الخطوات:
   ١) الزائر يكتب اسمه وإيمهيله  →  الخدمة (Apps Script) تبعتله كود ٦ أرقام.
   ٢) يكتب الكود  →  الخدمة تتأكد، تسجّل الصف في الشيت، وترجّع توكن.
   ٣) التوكن بيتحفظ على الجهاز، فمش هيتسأل تاني.

   لو الخدمة وقعت أو الشبكة قطعت: المعمل بيفتح برضه والمحاولة بتتحفظ محليًا
   (مش بنقفل زائر بسبب عطل عندنا).
   ============================================================================ */

/* ⬇⬇⬇  الإعدادات — المكان الوحيد اللي بيتعدل  ⬇⬇⬇ */

/* لينك الـWeb App بتاع Apps Script (بينتهي بـ /exec). */
var SIGNUP_SHEET_URL = "https://script.google.com/macros/s/AKfycby3FLhee5amo1mmtW3xGqn_GRXzx-liqnP0jgNaRV79AhccxPMQk6VTNF2kmRpceCMx/exec";

/* نفس المفتاح اللي في apps-script/Code.gs */
var SIGNUP_SHARED_KEY = "ha-lab-2026";

/* احتياطي: FormSubmit على الإيميل ده لو الخدمة مش متاحة خالص */
var SIGNUP_EMAIL = "hamada.wta@gmail.com";

/* وضع البوابة:
   "onEnter" = الصفحة ظاهرة للزائر، والبوابة بتفتح أول ما يدوس على أداة (المختار)
   "onLoad"  = الصفحة مقفولة من أول ما تفتح */
var GATE_MODE = "onEnter";

/* الصفحات اللي البوابة بتقف عندها في وضع onEnter (regex على المسار) */
var GATE_TARGETS = /\/lab(-pro)?(-[a-z0-9]+)?\.html$/i;

/* ⬆⬆⬆  خلاص، مفيش حاجة تانية تتعدل  ⬆⬆⬆ */

(function () {
  "use strict";

  var STORAGE_KEY   = "ha_lab_signup_v2";
  var LOCK_CLASS    = "ha-gate-locked";
  var FORM_ENDPOINT = "https://formsubmit.co/";
  var NET_TIMEOUT   = 30000;
  var RESEND_SEC    = 60;

  /* ---- اللغة ---- */
  var isEn = false;
  try {
    var q = new URLSearchParams(location.search).get("lang");
    isEn = q ? q === "en" : localStorage.getItem("ha_lang") === "en";
  } catch (e) { isEn = false; }

  var T = isEn ? {
    title: "Before you open the lab",
    sub: "Your name and email, then a 6-digit code we send you. The tools open straight after.",
    name: "Name", email: "Email", btn: "Send the code",
    nameErr: "Write your name.", emailErr: "Write a valid email.",
    note: "You won't be asked again on this device.",
    codeTitle: "Check your email",
    codeSub: "We sent a 6-digit code to",
    codeLabel: "The code", codeBtn: "Open the lab",
    codeErr: "That code isn't right.", codeErrLeft: "tries left",
    codeExpired: "The code expired. Send a new one.",
    resendIn: "Send again in", resend: "Send a new code",
    changeEmail: "Change the email",
    tooSoon: "Wait a moment, then try again.",
    sent: "Code sent."
  } : {
    title: "قبل ما تدخل المعمل",
    sub: "اسمك وإيميلك، وبعدها كود ٦ أرقام بنبعتهولك. المعمل بيفتح بعد الكود على طول.",
    name: "الاسم", email: "الإيميل", btn: "ابعتلي الكود",
    nameErr: "اكتب اسمك.", emailErr: "اكتب إيميل صحيح.",
    note: "مش هتتسأل تاني على الجهاز ده.",
    codeTitle: "شوف إيميلك",
    codeSub: "بعتنا كود ٦ أرقام على",
    codeLabel: "الكود", codeBtn: "ادخل المعمل",
    codeErr: "الكود مش صح.", codeErrLeft: "محاولات فاضلة",
    codeExpired: "الكود انتهى. اطلب كود جديد.",
    resendIn: "إعادة الإرسال بعد", resend: "ابعت كود جديد",
    changeEmail: "غيّر الإيميل",
    tooSoon: "استنى لحظة وجرب تاني.",
    sent: "الكود اتبعت."
  };

  /* ====================== الاتصال ====================== */

  function postJson(payload) {
    if (!SIGNUP_SHEET_URL) return Promise.reject(new Error("no_endpoint"));
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, NET_TIMEOUT);

    return fetch(SIGNUP_SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return { ok: false, error: "bad_json" }; });
    }).catch(function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function postToFormSubmit(rec) {
    if (!SIGNUP_EMAIL) return;
    var frameName = "ha-gate-sink";
    var iframe = document.createElement("iframe");
    iframe.name = frameName;
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";

    var form = document.createElement("form");
    form.action = FORM_ENDPOINT + SIGNUP_EMAIL;
    form.method = "POST";
    form.target = frameName;
    form.style.display = "none";
    form.setAttribute("accept-charset", "UTF-8");

    function hidden(n, v) {
      var i = document.createElement("input");
      i.type = "hidden"; i.name = n; i.value = v;
      form.appendChild(i);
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

  /* ---- تقرير PDF على إيميل الزائر ---- */
  window.HALab = window.HALab || {};
  window.HALab.sendReport = function (opts) {
    opts = opts || {};
    /* التوكن بيطلع من سجل التحقق، ومربوط بنفس الإيميل — السيرفر بيرفض غيره */
    var rec = readRecord();
    var tok = (rec && rec.token) ? rec.token : "";
    return postJson({
      action: "report", key: SIGNUP_SHARED_KEY, token: tok,
      to: opts.email || "", name: opts.name || "",
      tool: opts.tool || "", filename: opts.filename || "report.pdf",
      pdfBase64: opts.pdfBase64 || ""
    }).then(function (r) { return !!(r && r.ok); });
  };

  /* ---- السجل المحلي ---- */
  function readRecord() {
    var raw = null;
    /* localStorage أولا، ولو المتصفح مانعها (وضع خاص أو إعدادات خصوصية) نقرأ الكوكي */
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) {
      try {
        var m = document.cookie.match(new RegExp("(?:^|; )" + STORAGE_KEY + "=([^;]*)"));
        if (m) raw = decodeURIComponent(m[1]);
      } catch (e) {}
    }
    try {
      if (!raw) return null;
      var rec = JSON.parse(raw);
      /* a visitor who passed the code step is in, even when the service did not
         return a token (older deployment) or the answer was lost on the way back:
         the token is only needed for the emailed report, not for opening the lab */
      return rec && rec.email && (rec.token || rec.verified === true || rec.local === true) ? rec : null;
    } catch (e) { return null; }
  }

  function writeRecord(rec) {
    var json = JSON.stringify(rec);
    /* نكتب في الاتنين: التخزين المحلي، وكوكي احتياطي طول السنة.
       من غير الكوكي، أي متصفح بيقفل التخزين بيرجّع الزائر للبوابة بعد ما سجّل. */
    try { localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
    try { document.cookie = STORAGE_KEY + "=" + encodeURIComponent(json) + ";path=/;max-age=31536000;SameSite=Lax"; } catch (e) {}
  }

  if (readRecord()) return; /* متحقَّق قبل كده → مفيش بوابة */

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
    + "#ha-gate-root .ha-gate-sub b{color:#e9eef6;font-weight:700;direction:ltr;unicode-bidi:embed}"
    + "#ha-gate-root label{display:block;margin-block-end:14px;font-size:13px;font-weight:700;color:#c8d5e6}"
    + "#ha-gate-root input{display:block;width:100%;margin-block-start:7px;padding:12px 14px;"
    + "font:inherit;font-size:15px;color:#fff;background:#08172a;border:1px solid #22405f;"
    + "border-radius:11px;outline:none;transition:border-color .15s,box-shadow .15s}"
    + "#ha-gate-root input:focus{border-color:#faad35;box-shadow:0 0 0 3px rgba(250,173,53,.16)}"
    + "#ha-gate-root input[dir=ltr]{text-align:left}"
    + "#ha-gate-root input#ha-code{letter-spacing:.5em;font-size:22px;font-weight:800;text-align:center;direction:ltr}"
    + "#ha-gate-root .ha-gate-err{margin:0 0 12px;font-size:13px;font-weight:700;color:#ff9b9b}"
    + "#ha-gate-root .ha-gate-ok{margin:0 0 12px;font-size:13px;font-weight:700;color:#8fe0a8}"
    + "#ha-gate-root button{width:100%;margin-block-start:4px;padding:13px 16px;font:inherit;"
    + "font-size:15px;font-weight:800;color:#06111f;background:linear-gradient(135deg,#faad35,#f0a01f);"
    + "border:0;border-radius:11px;cursor:pointer;transition:transform .1s,filter .15s}"
    + "#ha-gate-root button:hover{filter:brightness(1.06)}"
    + "#ha-gate-root button:active{transform:translateY(1px)}"
    + "#ha-gate-root button[disabled]{opacity:.6;cursor:default}"
    + "#ha-gate-root .ha-gate-link{display:block;width:100%;margin-block-start:12px;padding:6px;"
    + "background:none;border:0;color:#9db0c8;font:inherit;font-size:13px;font-weight:700;"
    + "text-decoration:underline;cursor:pointer}"
    + "#ha-gate-root .ha-gate-note{margin:14px 0 0;font-size:12px;line-height:1.6;color:#7e93ad;text-align:center}"
    + "@media (max-width:420px){#ha-gate-root h2{font-size:20px}#ha-gate-root .ha-gate-card{padding:22px 18px 18px}}";

  var styleInjected = false, pendingHref = null;

  function injectStyle() {
    if (styleInjected) return;
    styleInjected = true;
    var styleEl = document.createElement("style");
    styleEl.id = "ha-gate-style";
    styleEl.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function lock() {
    injectStyle();
    document.documentElement.className += (document.documentElement.className ? " " : "") + LOCK_CLASS;
  }

  function startGate(href) {
    if (href) pendingHref = href;
    lock();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", build);
    } else {
      build();
    }
  }

  /* ====================== الواجهة ====================== */

  var root = null, card = null, ticker = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function openLab() {
    if (ticker) { clearInterval(ticker); ticker = null; }
    document.documentElement.className = document.documentElement.className
      .replace(new RegExp("(^|\\s)" + LOCK_CLASS + "(\\s|$)"), " ")
      .replace(/\s+/g, " ").trim();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; card = null;
    if (pendingHref) {
      var go = pendingHref;
      pendingHref = null;
      try { location.assign(go); } catch (e) {}
    }
  }

  function meta() {
    return {
      page: location.pathname,
      ref: document.referrer || "",
      ua: navigator.userAgent || ""
    };
  }

  function shell() {
    card.textContent = "";
    var mark = el("div", "ha-gate-mark");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "HA";
    card.appendChild(mark);
  }

  /* ---------- الخطوة ١: الاسم والإيميل ---------- */
  function renderForm(prefill) {
    shell();
    card.appendChild(el("h2", null, T.title));
    card.appendChild(el("p", "ha-gate-sub", T.sub));

    var form = el("form");
    form.setAttribute("novalidate", "novalidate");

    function field(labelText, type, name, dir) {
      var label = el("label", null, labelText);
      var input = el("input");
      input.type = type; input.name = name; input.autocomplete = name;
      if (dir) input.setAttribute("dir", dir);
      input.required = true;
      if (prefill && prefill[name]) input.value = prefill[name];
      label.appendChild(input);
      form.appendChild(label);
      return input;
    }

    var nameInput = field(T.name, "text", "name");
    var emailInput = field(T.email, "email", "email", "ltr");

    var msg = el("p", "ha-gate-err");
    msg.setAttribute("role", "alert");
    msg.hidden = true;
    form.appendChild(msg);

    var btn = el("button", null, T.btn);
    btn.type = "submit";
    form.appendChild(btn);

    form.appendChild(el("p", "ha-gate-note", T.note));
    card.appendChild(form);

    function show(text, ok) {
      msg.textContent = text;
      msg.className = ok ? "ha-gate-ok" : "ha-gate-err";
      msg.hidden = false;
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      msg.hidden = true;

      var name = (nameInput.value || "").trim();
      var email = (emailInput.value || "").trim();

      if (!name) { show(T.nameErr); nameInput.focus(); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { show(T.emailErr); emailInput.focus(); return; }

      btn.disabled = true;

      var m = meta();
      postJson({
        action: "requestCode", key: SIGNUP_SHARED_KEY,
        name: name, email: email, page: m.page, ref: m.ref, ua: m.ua
      }).then(function (r) {
        if (r && r.ok) {
          renderCode(name, email, 0);
          return;
        }
        if (r && r.error === "too_soon") {
          btn.disabled = false;
          show(T.tooSoon + (r.retryAfter ? " (" + r.retryAfter + ")" : ""));
          return;
        }
        /* الخدمة ردّت بخطأ منطقي → قوله واقفل */
        btn.disabled = false;
        show((r && r.error) ? (isEn ? "Something went wrong. Try again." : "حصلت مشكلة. جرب تاني.") : T.tooSoon);
      }).catch(function () {
        /* عطل شبكة/خدمة → منقفلش الزائر */
        writeRecord({ name: name, email: email, at: new Date().toISOString(), token: "", verified: false });
        postToFormSubmit({ name: name, email: email });
        openLab();
      });
    });

    try { (prefill && prefill.name ? emailInput : nameInput).focus(); } catch (e) {}
  }

  /* ---------- الخطوة ٢: الكود ---------- */
  function renderCode(name, email, waitSec) {
    shell();
    card.appendChild(el("h2", null, T.codeTitle));

    var sub = el("p", "ha-gate-sub");
    sub.appendChild(document.createTextNode(T.codeSub + " "));
    sub.appendChild(el("b", null, email));
    card.appendChild(sub);

    var form = el("form");
    form.setAttribute("novalidate", "novalidate");

    var label = el("label", null, T.codeLabel);
    var input = el("input");
    input.id = "ha-code";
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "one-time-code";
    input.maxLength = 6;
    input.setAttribute("dir", "ltr");
    label.appendChild(input);
    form.appendChild(label);

    input.addEventListener("input", function () {
      input.value = input.value.replace(/\D/g, "").slice(0, 6);
    });

    var msg = el("p", "ha-gate-err");
    msg.setAttribute("role", "alert");
    msg.hidden = true;
    form.appendChild(msg);

    var btn = el("button", null, T.codeBtn);
    btn.type = "submit";
    form.appendChild(btn);

    var resend = el("button", "ha-gate-link", T.resend);
    resend.type = "button";
    resend.disabled = true;
    form.appendChild(resend);

    var change = el("button", "ha-gate-link", T.changeEmail);
    change.type = "button";
    form.appendChild(change);

    card.appendChild(form);

    function show(text, ok) {
      msg.textContent = text;
      msg.className = ok ? "ha-gate-ok" : "ha-gate-err";
      msg.hidden = false;
    }

    /* عدّاد إعادة الإرسال */
    var left = waitSec || RESEND_SEC;
    if (ticker) clearInterval(ticker);
    function tick() {
      if (left > 0) {
        resend.disabled = true;
        resend.textContent = T.resendIn + " " + left + "s";
        left--;
      } else {
        resend.disabled = false;
        resend.textContent = T.resend;
        clearInterval(ticker); ticker = null;
      }
    }
    tick();
    ticker = setInterval(tick, 1000);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      msg.hidden = true;
      var code = (input.value || "").replace(/\D/g, "");
      if (code.length !== 6) { show(isEn ? "The code is 6 digits." : "الكود ٦ أرقام."); input.focus(); return; }

      btn.disabled = true;
      var m = meta();
      postJson({
        action: "verifyCode", key: SIGNUP_SHARED_KEY,
        email: email, code: code, name: name, page: m.page, ref: m.ref, ua: m.ua
      }).then(function (r) {
        if (r && r.ok) {
          writeRecord({ name: name, email: email, token: r.token || "", at: new Date().toISOString(), verified: true });
          openLab();
          return;
        }
        btn.disabled = false;
        if (r && r.error === "wrong") {
          show(T.codeErr + (r.triesLeft != null
            ? (isEn ? " Tries left: " + r.triesLeft : " فاضل " + r.triesLeft + " محاولات")
            : ""));
          input.focus();
          return;
        }
        if (r && (r.error === "expired" || r.error === "no_code" || r.error === "too_many")) {
          /* the code is single use: if the first answer was lost, the second try
             finds no code at all, so this is "used or expired", not "wrong" */
          show(T.codeExpired);
          left = 0; tick();
          return;
        }
        show(isEn ? "Something went wrong. Try again." : "حصلت مشكلة. جرب تاني.");
      }).catch(function () {
        /* عطل شبكة → منقفلش الزائر، ونسجّل دخولًا محليًا مقبولًا عشان مايتقفلش
           تاني في الزيارة الجاية (التوكن مش موجود، فتقارير الإيميل مش هتشتغل) */
        writeRecord({ name: name, email: email, at: new Date().toISOString(), token: "", verified: false, local: true });
        postToFormSubmit({ name: name, email: email });
        openLab();
      });
    });

    resend.addEventListener("click", function () {
      resend.disabled = true;
      var m = meta();
      postJson({
        action: "requestCode", key: SIGNUP_SHARED_KEY,
        name: name, email: email, page: m.page, ref: m.ref, ua: m.ua
      }).then(function (r) {
        if (r && r.ok) { show(T.sent, true); left = RESEND_SEC; tick(); return; }
        if (r && r.error === "too_soon") { show(T.tooSoon); left = r.retryAfter || 30; tick(); return; }
        show(isEn ? "Couldn't send. Try again." : "مقدرناش نبعت. جرب تاني.");
        resend.disabled = false;
      }).catch(function () {
        show(isEn ? "Couldn't send. Try again." : "مقدرناش نبعت. جرب تاني.");
        resend.disabled = false;
      });
    });

    change.addEventListener("click", function () {
      renderForm({ name: name, email: email });
    });

    try { input.focus(); } catch (e) {}
  }

  function build() {
    if (root || !document.body) return;
    root = el("div");
    root.id = "ha-gate-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "ha-gate-title");
    root.setAttribute("dir", isEn ? "ltr" : "rtl");
    card = el("div", "ha-gate-card");
    root.appendChild(card);
    document.body.appendChild(root);
    renderForm(null);
    var h = card.querySelector("h2");
    if (h) h.id = "ha-gate-title";
  }

  /* ---- تشغيل البوابة ---- */
  function isLabTarget(url) {
    try {
      var u = new URL(url, location.href);
      if (u.origin !== location.origin) return false;
      return GATE_TARGETS.test(u.pathname);
    } catch (e) { return false; }
  }

  if (GATE_MODE === "onLoad") {
    startGate(null);
  } else {
    /* وضع onEnter: الصفحة ظاهرة، والبوابة بتفتح عند أول ضغطة على أداة */
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target === "_blank") return;
      if (!isLabTarget(a.href)) return;
      ev.preventDefault();
      ev.stopPropagation();
      startGate(a.href);
    }, true);
  }
})();
