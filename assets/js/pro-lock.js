/* ============================================================
   شاشة قفل معمل الأدوات المتقدم
   ------------------------------------------------------------
   الصفحة بتفضل مخفية لحد ما المفتاح يبقى صح. المفتاح نفسه في
   pro-key.js. بعد الدخول بيتحفظ على الجهاز (هاش للمفتاح، مش
   المفتاح نفسه)، فمش هيتسأل تاني إلا لو المفتاح اتغير.
   ============================================================ */

(function () {
  "use strict";

  var STORE_KEY = "ha_pro_access_v1";
  var LOCK_ID   = "pro-lock";
  var LOCKED    = "pro-locked";
  var MAIL      = "hamada.wta@gmail.com";

  /* ---- هاش بسيط (مش تشفير — بس عشان المفتاح ميتخزنش كنص) ---- */
  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) {
      h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    }
    return "v1:" + (h >>> 0).toString(36);
  }

  var currentKey = String(window.HA_PRO_KEY || "");
  var expected = hash(currentKey);

  function stored() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function remember(v) {
    try { localStorage.setItem(STORE_KEY, v); } catch (e) {}
  }

  /* مفتاح فاضي أو CHANGE_ME → المعمل مقفول برضه (مش مفتوح بالغلط) */
  var openAlready = stored() && stored() === expected && currentKey && currentKey !== "CHANGE_ME";
  if (openAlready) return;

  /* ---- قفل قبل الرسم ---- */
  var css = ""
    + "html." + LOCKED + "{overflow:hidden!important}"
    + "html." + LOCKED + " body>*:not(#" + LOCK_ID + "){visibility:hidden!important}"
    + "#" + LOCK_ID + "{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;"
    + "justify-content:center;padding:20px;box-sizing:border-box;"
    + "background:radial-gradient(120% 120% at 50% 0%,#0d2340 0%,#06111f 60%,#040d17 100%);"
    + "font-family:'Cairo','Segoe UI',Tahoma,system-ui,sans-serif;color:#e9eef6;"
    + "-webkit-font-smoothing:antialiased}"
    + "#" + LOCK_ID + " *{box-sizing:border-box}"
    + "#" + LOCK_ID + " .pl-card{width:100%;max-width:440px;background:#0b1c30;"
    + "border:1px solid rgba(250,173,53,.22);border-radius:18px;padding:28px 24px 22px;"
    + "box-shadow:0 24px 60px rgba(0,0,0,.55);text-align:start}"
    + "#" + LOCK_ID + " .pl-mark{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;"
    + "justify-content:center;font-weight:800;background:linear-gradient(135deg,#faad35,#e08a12);"
    + "color:#06111f;font-size:16px;margin-block-end:16px}"
    + "#" + LOCK_ID + " h1{margin:0 0 6px;font-size:23px;line-height:1.35;font-weight:800;color:#fff}"
    + "#" + LOCK_ID + " .pl-sub{margin:0 0 20px;font-size:14px;line-height:1.7;color:#9db0c8}"
    + "#" + LOCK_ID + " .pl-badge{display:inline-block;margin-block-end:14px;padding:4px 10px;border-radius:999px;"
    + "background:rgba(250,173,53,.12);border:1px solid rgba(250,173,53,.35);color:#faad35;"
    + "font-size:12px;font-weight:800}"
    + "#" + LOCK_ID + " label{display:block;margin-block-end:12px;font-size:13px;font-weight:700;color:#c8d5e6}"
    + "#" + LOCK_ID + " input{display:block;width:100%;margin-block-start:7px;padding:12px 14px;font:inherit;"
    + "font-size:15px;color:#fff;background:#08172a;border:1px solid #22405f;border-radius:11px;"
    + "outline:none;transition:border-color .15s,box-shadow .15s}"
    + "#" + LOCK_ID + " input:focus{border-color:#faad35;box-shadow:0 0 0 3px rgba(250,173,53,.16)}"
    + "#" + LOCK_ID + " .pl-err{margin:0 0 10px;font-size:13px;font-weight:700;color:#ff9b9b}"
    + "#" + LOCK_ID + " button{width:100%;margin-block-start:4px;padding:13px 16px;font:inherit;font-size:15px;"
    + "font-weight:800;color:#06111f;background:linear-gradient(135deg,#faad35,#f0a01f);border:0;"
    + "border-radius:11px;cursor:pointer}"
    + "#" + LOCK_ID + " button:hover{filter:brightness(1.06)}"
    + "#" + LOCK_ID + " .pl-ask{display:block;width:100%;margin-block-start:12px;padding:6px;background:none;"
    + "border:0;color:#9db0c8;font:inherit;font-size:13px;font-weight:700;text-decoration:underline;cursor:pointer}"
    + "#" + LOCK_ID + " .pl-note{margin:14px 0 0;font-size:12px;line-height:1.6;color:#7e93ad;text-align:center}"
    + "@media (max-width:420px){#" + LOCK_ID + " h1{font-size:20px}#" + LOCK_ID + " .pl-card{padding:22px 18px 18px}}";

  var st = document.createElement("style");
  st.appendChild(document.createTextNode(css));
  (document.head || document.documentElement).appendChild(st);
  document.documentElement.className += " " + LOCKED;

  function build() {
    if (document.getElementById(LOCK_ID) || !document.body) return;

    var root = document.createElement("div");
    root.id = LOCK_ID;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "pl-title");
    root.setAttribute("dir", "rtl");

    var card = document.createElement("div");
    card.className = "pl-card";

    var mark = document.createElement("div");
    mark.className = "pl-mark";
    mark.textContent = "HA";

    var badge = document.createElement("div");
    badge.className = "pl-badge";
    badge.textContent = "وصول بالاشتراك";

    var h1 = document.createElement("h1");
    h1.id = "pl-title";
    h1.textContent = "معمل أدوات الجودة";

    var sub = document.createElement("p");
    sub.className = "pl-sub";
    sub.textContent = "خمس عشرة أداة متكاملة. اكتب مفتاح الوصول اللي وصلك، والمعمل هيفتح على طول.";

    var form = document.createElement("form");
    form.setAttribute("novalidate", "novalidate");

    var label = document.createElement("label");
    label.textContent = "مفتاح الوصول";
    var input = document.createElement("input");
    input.type = "password";
    input.autocomplete = "current-password";
    input.setAttribute("dir", "ltr");
    input.required = true;
    label.appendChild(input);
    form.appendChild(label);

    var err = document.createElement("p");
    err.className = "pl-err";
    err.setAttribute("role", "alert");
    err.hidden = true;
    form.appendChild(err);

    var btn = document.createElement("button");
    btn.type = "submit";
    btn.textContent = "ادخل المعمل";
    form.appendChild(btn);

    var ask = document.createElement("button");
    ask.type = "button";
    ask.className = "pl-ask";
    ask.textContent = "اطلب الوصول";
    ask.addEventListener("click", function () {
      var href = "mailto:" + MAIL +
        "?subject=" + encodeURIComponent("طلب وصول — معمل أدوات الجودة") +
        "&body=" + encodeURIComponent("السلام عليكم،\nعايز أطلب الوصول لمعمل أدوات الجودة.\n\nالاسم: \nالشغل: \n");
      location.href = href;
    });
    form.appendChild(ask);

    var note = document.createElement("p");
    note.className = "pl-note";
    note.textContent = "المفتاح بيتحفظ على جهازك، فمش هتكتبه تاني.";
    form.appendChild(note);

    card.appendChild(mark);
    card.appendChild(badge);
    card.appendChild(h1);
    card.appendChild(sub);
    card.appendChild(form);
    root.appendChild(card);
    document.body.appendChild(root);

    function unlock() {
      document.documentElement.className = document.documentElement.className
        .replace(new RegExp("(^|\\s)" + LOCKED + "(\\s|$)"), " ")
        .replace(/\s+/g, " ").trim();
      if (root.parentNode) root.parentNode.removeChild(root);
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = String(input.value || "").trim();
      if (!v) { input.focus(); return; }
      if (hash(v) === expected && currentKey && currentKey !== "CHANGE_ME") {
        remember(expected);
        unlock();
        return;
      }
      err.textContent = "المفتاح مش صح. لو معندكش مفتاح، اطلب الوصول من تحت.";
      err.hidden = false;
      input.select();
    });

    try { input.focus(); } catch (e) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
