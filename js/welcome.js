/* Responsive Y2K Dreamcore splash screen — once per browser-tab session.
 * Automatically picks Desktop (16:9), Tablet (4:3), or Mobile (9:16) art
 * based on viewport dimensions & aspect ratio, layered with live CRT TV snow. */
(function () {
  var KEY = "sumiger-welcome";

  function seen() {
    try {
      return sessionStorage.getItem(KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function markSeen() {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch (e) {}
  }

  function clearGate() {
    document.documentElement.classList.remove("welcome-pending");
    document.documentElement.classList.remove("welcome-open");
  }

  if (seen()) {
    clearGate();
    return;
  }

  document.documentElement.classList.add("welcome-pending");

  function pickDeviceArt() {
    var w = window.innerWidth || (window.screen && window.screen.width) || 1280;
    var h = window.innerHeight || (window.screen && window.screen.height) || 720;
    var ratio = w / Math.max(h, 1);
    if (ratio < 0.85 || (w <= 640 && ratio < 1.05)) {
      return { kind: "mobile", src: "/images/welcome-mobile.jpg" };
    }
    if (ratio < 1.42 || w <= 1080) {
      return { kind: "tablet", src: "/images/welcome-tablet.jpg" };
    }
    return { kind: "desktop", src: "/images/welcome-desktop.jpg" };
  }

  function startSnow(canvas) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var ctx = canvas && canvas.getContext && canvas.getContext("2d");
    if (!ctx) return function () {};

    var sw = 200;
    var sh = 120;
    canvas.width = sw;
    canvas.height = sh;
    var img = ctx.createImageData(sw, sh);
    var buf32 = new Uint32Array(img.data.buffer);
    var stopped = false;
    var timer = 0;

    function frame() {
      if (stopped) return;
      for (var i = 0; i < buf32.length; i++) {
        var v = (Math.random() * 255) | 0;
        // High-contrast analog TV snow pixels with subtle alpha
        var a = v > 195 ? 115 : (v < 50 ? 70 : 28);
        buf32[i] = (a << 24) | (v << 16) | (v << 8) | v;
      }
      ctx.putImageData(img, 0, 0);
      if (!reduced) {
        timer = window.setTimeout(frame, 75);
      }
    }

    frame();
    return function stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }

  function open() {
    try {
      mount();
    } catch (e) {
      clearGate();
    }
  }

  function mount() {
    if (!document.body || seen()) {
      clearGate();
      return;
    }

    var art = pickDeviceArt();
    var modal = document.createElement("div");
    modal.className = "welcome-modal welcome-modal--" + art.kind;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "welcome-tagline");
    modal.innerHTML =
      '<img class="welcome-bg-img" src="' + art.src + '" alt="" aria-hidden="true">' +
      '<canvas class="welcome-snow" aria-hidden="true"></canvas>' +
      '<div class="welcome-scanlines" aria-hidden="true"></div>' +
      '<div class="welcome-bottom">' +
        '<p id="welcome-tagline" class="welcome-tagline" data-i18n="welcome_tagline">欢迎回到千禧年</p>' +
        '<div class="welcome-dock">' +
          '<span class="welcome-title" data-i18n="welcome_title">Sumiger</span>' +
          '<button type="button" class="welcome-enter" data-i18n="welcome_enter">进入</button>' +
        "</div>" +
      "</div>";

    var bgImg = modal.querySelector(".welcome-bg-img");
    var currentKind = art.kind;

    function onResize() {
      var next = pickDeviceArt();
      if (next.kind !== currentKind) {
        currentKind = next.kind;
        bgImg.src = next.src;
        modal.className = "welcome-modal welcome-modal--" + next.kind;
      }
    }

    var stopSnow = startSnow(modal.querySelector(".welcome-snow"));
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);

    function dismiss() {
      if (modal.classList.contains("is-leaving")) return;
      markSeen();
      stopSnow();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      modal.classList.add("is-leaving");
      setTimeout(function () {
        var nodes = document.body.children;
        for (var i = 0; i < nodes.length; i++) nodes[i].removeAttribute("inert");
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        clearGate();
        var main = document.getElementById("main");
        if (main && main.focus) main.focus({ preventScroll: true });
      }, 320);
    }

    document.body.appendChild(modal);
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] !== modal) kids[i].setAttribute("inert", "");
    }
    document.documentElement.classList.add("welcome-open");
    document.documentElement.classList.remove("welcome-pending");

    if (window.SumigerI18n && typeof window.SumigerI18n.reapply === "function") {
      window.SumigerI18n.reapply();
    }

    var btn = modal.querySelector(".welcome-enter");
    btn.addEventListener("click", dismiss);
    modal.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        dismiss();
      } else if (ev.key === "Tab") {
        ev.preventDefault();
        btn.focus();
      }
    });
    btn.focus({ preventScroll: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", open);
  } else {
    open();
  }
})();
